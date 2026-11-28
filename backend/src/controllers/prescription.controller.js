import fs from 'fs/promises';
import Prescription from '../models/Prescription.model.js';
import { processPrescription, analyseWrittenPrescription } from '../services/prescription.processor.js';
import { mlHealth } from '../services/ml.service.js';

const MAX_PREVIEW_BYTES = 1.5 * 1024 * 1024;
const LIST_FIELDS = '-imagePreview -fhir -ocrText';
const escapeRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const summary = (p) => ({
    id: p._id,
    patientName: p.patientName,
    patientEmail: p.patientEmail,
    createdAt: p.createdAt,
    status: p.status,
    source: p.source,
    riskScore: p.riskScore,
    riskLevel: p.riskLevel,
    reviewStatus: p.reviewStatus,
    uploadedByName: p.uploadedByName,
    uploadedByRole: p.uploadedByRole,
    medicines: (p.medicines || []).map((m) => m.name),
    interactions: p.interactions || [],
    errorMessage: p.errorMessage,
});

/** Which prescriptions may this user see? */
export const scopeFor = (user) =>
    user.role === 'patient' ? { patientEmail: user.email } : { uploadedBy: user._id };

const canSee = (user, p) =>
    user.role === 'patient'
        ? p.patientEmail && p.patientEmail === user.email
        : String(p.uploadedBy) === String(user._id) || user.role === 'pharmacist' || user.role === 'doctor';

const parseMedicines = (list) =>
    (Array.isArray(list) ? list : [])
        .map((m) => ({
            name: String(m?.name || '').trim().slice(0, 80),
            dosage: String(m?.dosage || '').trim().slice(0, 40) || null,
            frequency: String(m?.frequency || '').trim().slice(0, 40) || null,
            duration: String(m?.duration || '').trim().slice(0, 40) || null,
        }))
        .filter((m) => m.name);
const fullName = (u) => [u.firstName, u.lastName].filter(Boolean).join(' ');

const cleanEmail = (e) => {
    const v = String(e || '').trim().toLowerCase();
    return /^\S+@\S+\.\S+$/.test(v) ? v : null;
};

// @route POST /api/prescriptions/upload  (pharmacist, doctor, patient)
export const uploadPrescription = async (req, res, next) => {
    try {
        if (!req.file) {
            res.status(400);
            throw new Error(req.fileValidationError || 'Please upload an image file');
        }
        const isPatient = req.user.role === 'patient';
        const patientName = isPatient ? fullName(req.user) : String(req.body.patientName || '').trim();
        if (!patientName) {
            res.status(400);
            throw new Error('Please provide the patient name');
        }
        const patientEmail = isPatient ? req.user.email : cleanEmail(req.body.patientEmail);

        let imagePreview = null;
        if (req.file.size <= MAX_PREVIEW_BYTES) {
            const buf = await fs.readFile(req.file.path);
            imagePreview = `data:${req.file.mimetype};base64,${buf.toString('base64')}`;
        }

        const prescription = await Prescription.create({
            patientName,
            patientEmail,
            uploadedBy: req.user._id,
            uploadedByRole: req.user.role,
            uploadedByName: fullName(req.user),
            imagePath: req.file.originalname || req.file.filename,
            imagePreview,
            source: 'scan',
            status: 'uploaded',
        });

        // Processed inside the request — serverless functions stop after responding.
        await processPrescription(prescription, req.file);

        res.status(200).json({
            success: prescription.status === 'analyzed',
            prescriptionId: prescription._id,
            status: prescription.status,
            errorMessage: prescription.errorMessage,
            riskLevel: prescription.riskLevel,
        });
    } catch (error) {
        next(error);
    }
};

// @route POST /api/prescriptions/write  (doctor)
// body: { patientName, patientEmail?, notes?, medicines: [{ name, dosage, frequency, duration }] }
export const writePrescription = async (req, res, next) => {
    try {
        const patientName = String(req.body.patientName || '').trim();
        const meds = parseMedicines(req.body.medicines);
        if (patientName.length < 2) {
            res.status(400);
            throw new Error('Please provide the patient name');
        }
        if (!meds.length) {
            res.status(400);
            throw new Error('Add at least one medicine');
        }

        const prescription = await Prescription.create({
            patientName,
            patientEmail: cleanEmail(req.body.patientEmail),
            uploadedBy: req.user._id,
            uploadedByRole: req.user.role,
            uploadedByName: fullName(req.user),
            doctorNotes: String(req.body.notes || '').trim() || null,
            source: 'written',
            status: 'processing',
        });
        await analyseWrittenPrescription(prescription, meds);

        res.status(prescription.status === 'analyzed' ? 201 : 200).json({
            success: prescription.status === 'analyzed',
            prescriptionId: prescription._id,
            status: prescription.status,
            errorMessage: prescription.errorMessage,
        });
    } catch (error) {
        next(error);
    }
};

// @route GET /api/prescriptions/:id/status
export const getPrescriptionStatus = async (req, res, next) => {
    try {
        const p = await Prescription.findById(req.params.id).select('status errorMessage uploadedBy patientEmail');
        if (!p || !canSee(req.user, p)) {
            res.status(404);
            throw new Error('Prescription not found');
        }
        res.status(200).json({ success: true, prescriptionId: p._id, status: p.status, errorMessage: p.errorMessage });
    } catch (error) {
        next(error);
    }
};

// @route GET /api/prescriptions/:id/report
export const getPrescriptionReport = async (req, res, next) => {
    try {
        const p = await Prescription.findById(req.params.id);
        if (!p || !canSee(req.user, p)) {
            res.status(404);
            throw new Error('Prescription not found');
        }
        if (p.status !== 'analyzed') {
            res.status(400);
            throw new Error(p.errorMessage || `Report not ready. Current status: ${p.status}`);
        }
        res.status(200).json({
            success: true,
            _id: p._id,
            patientName: p.patientName,
            patientEmail: p.patientEmail,
            source: p.source,
            uploadedByName: p.uploadedByName,
            uploadedByRole: p.uploadedByRole,
            isOwner: String(p.uploadedBy) === String(req.user._id),
            doctorNotes: p.doctorNotes,
            extractedDrugs: p.extractedDrugs,
            interactionWarnings: p.interactionWarnings,
            medicines: p.medicines,
            interactions: p.interactions,
            riskScore: p.riskScore,
            riskLevel: p.riskLevel,
            ocrText: p.ocrText,
            ocrConfidence: p.ocrConfidence,
            ocrMethod: p.ocrMethod,
            processingMs: p.processingMs,
            imagePreview: p.imagePreview,
            reviewStatus: p.reviewStatus,
            reviewNote: p.reviewNote,
            reviewedAt: p.reviewedAt,
            editedAt: p.editedAt,
            editedByName: p.editedByName,
            aiMedicines: p.aiMedicines,
            suggestions: String(p.uploadedBy) === String(req.user._id) ? p.suggestions || [] : [],
            fhir: p.fhir,
            createdAt: p.createdAt,
        });
    } catch (error) {
        next(error);
    }
};

// @route GET /api/prescriptions?limit=20&q=
export const listPrescriptions = async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit, 10) || 20, 200);
        const filter = { ...scopeFor(req.user) };
        if (req.query.patient) filter.patientName = new RegExp(`^${escapeRx(req.query.patient)}$`, 'i');
        const items = await Prescription.find(filter).sort({ createdAt: -1 }).limit(limit).select(LIST_FIELDS);
        res.status(200).json({ success: true, items: items.map(summary) });
    } catch (error) {
        next(error);
    }
};

// @route GET /api/prescriptions/search?q=  (top search bar)
export const searchPrescriptions = async (req, res, next) => {
    try {
        const q = String(req.query.q || '').trim();
        if (q.length < 2) return res.status(200).json({ success: true, items: [] });
        const rx = new RegExp(escapeRx(q), 'i');
        const items = await Prescription.find({
            ...scopeFor(req.user),
            $or: [{ patientName: rx }, { patientEmail: rx }, { extractedDrugs: rx }, { 'medicines.detectedAs': rx }],
        })
            .sort({ createdAt: -1 })
            .limit(8)
            .select(LIST_FIELDS);
        res.status(200).json({ success: true, items: items.map(summary) });
    } catch (error) {
        next(error);
    }
};

// @route GET /api/prescriptions/stats
export const getStats = async (req, res, next) => {
    try {
        const scope = scopeFor(req.user);
        const [agg] = await Prescription.aggregate([
            { $match: scope },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    highRisk: { $sum: { $cond: [{ $eq: ['$riskLevel', 'high'] }, 1, 0] } },
                    pending: {
                        $sum: { $cond: [{ $and: [{ $eq: ['$status', 'analyzed'] }, { $eq: ['$reviewStatus', 'pending'] }] }, 1, 0] },
                    },
                    avgOcr: { $avg: '$ocrConfidence' },
                    failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
                    patients: { $addToSet: { $toLower: '$patientName' } },
                },
            },
        ]);

        const open = await Prescription.find({
            ...scope,
            status: 'analyzed',
            reviewStatus: 'pending',
            riskLevel: { $in: ['high', 'medium'] },
        })
            .sort({ riskScore: -1, createdAt: -1 })
            .limit(5)
            .select(LIST_FIELDS);

        res.status(200).json({
            success: true,
            stats: {
                totalScans: agg?.total || 0,
                highRiskAlerts: agg?.highRisk || 0,
                pendingReviews: agg?.pending || 0,
                ocrAccuracy: agg?.avgOcr != null ? Math.round(agg.avgOcr * 1000) / 10 : null,
                failed: agg?.failed || 0,
                patients: agg?.patients?.length || 0,
            },
            alerts: open.map(summary),
        });
    } catch (error) {
        next(error);
    }
};

// @route GET /api/prescriptions/patients  (doctor / pharmacist registry)
export const listPatients = async (req, res, next) => {
    try {
        const rows = await Prescription.aggregate([
            { $match: { uploadedBy: req.user._id, status: 'analyzed' } },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: { $toLower: '$patientName' },
                    name: { $first: '$patientName' },
                    email: { $max: '$patientEmail' },
                    lastVisit: { $first: '$createdAt' },
                    lastId: { $first: '$_id' },
                    prescriptions: { $sum: 1 },
                    maxRisk: { $max: '$riskScore' },
                    pending: { $sum: { $cond: [{ $eq: ['$reviewStatus', 'pending'] }, 1, 0] } },
                    meds: { $first: '$extractedDrugs' },
                },
            },
            { $sort: { lastVisit: -1 } },
            { $limit: 200 },
        ]);
        res.status(200).json({
            success: true,
            items: rows.map((r) => ({
                key: r._id,
                name: r.name,
                email: r.email,
                lastVisit: r.lastVisit,
                lastPrescriptionId: r.lastId,
                prescriptions: r.prescriptions,
                riskScore: r.maxRisk ?? 0,
                riskLevel: (r.maxRisk ?? 0) >= 70 ? 'high' : (r.maxRisk ?? 0) >= 50 ? 'medium' : 'low',
                pending: r.pending,
                currentMedicines: r.meds || [],
            })),
        });
    } catch (error) {
        next(error);
    }
};

// @route PATCH /api/prescriptions/:id/review  { decision: 'approved'|'rejected'|'pending', note }
export const reviewPrescription = async (req, res, next) => {
    try {
        const { decision, note } = req.body;
        if (!['approved', 'rejected', 'pending'].includes(decision)) {
            res.status(400);
            throw new Error("decision must be 'approved', 'rejected' or 'pending'");
        }
        const p = await Prescription.findOne({ _id: req.params.id, uploadedBy: req.user._id });
        if (!p) {
            res.status(404);
            throw new Error('Prescription not found');
        }
        p.reviewStatus = decision;
        p.reviewNote = note || null;
        p.reviewedAt = decision === 'pending' ? null : new Date();
        await p.save();
        res.status(200).json({ success: true, item: summary(p) });
    } catch (error) {
        next(error);
    }
};

// @route PATCH /api/prescriptions/:id/medicines  (whoever uploaded/wrote it)
// body: { medicines: [{ name, dosage?, frequency?, duration? }] }
// Human-in-the-loop: correct what the AI read, then interactions + risk are re-checked.
export const editMedicines = async (req, res, next) => {
    try {
        const meds = parseMedicines(req.body.medicines);
        if (!Array.isArray(req.body.medicines)) {
            res.status(400);
            throw new Error('medicines must be a list');
        }
        if (meds.length > 15) {
            res.status(400);
            throw new Error('A prescription can have at most 15 medicines');
        }
        const p = await Prescription.findOne({ _id: req.params.id, uploadedBy: req.user._id });
        if (!p) {
            res.status(404);
            throw new Error('Prescription not found');
        }
        if (p.status !== 'analyzed') {
            res.status(400);
            throw new Error('Only an analysed prescription can be edited');
        }
        if (!p.editedAt) p.aiMedicines = (p.medicines || []).map((m) => m.name);
        const previous = p.medicines || [];
        const who = fullName(req.user) || req.user.role;
        const label = `Added by ${req.user.role}`;

        if (!meds.length) {
            // everything removed -> nothing to check
            p.medicines = [];
            p.interactions = [];
            p.extractedDrugs = [];
            p.interactionWarnings = [];
            p.riskScore = 0;
            p.riskLevel = 'low';
            p.reviewStatus = 'clear';
        } else {
            const ocrMs = p.processingMs;
            await analyseWrittenPrescription(p, meds, { previous, addedBy: label });
            if (p.status !== 'analyzed') {
                // ML service failed: keep the old (still valid) result instead of a broken report
                const msg = p.errorMessage;
                await Prescription.updateOne({ _id: p._id }, { $set: { status: 'analyzed', errorMessage: null } });
                res.status(502);
                throw new Error(msg || 'Could not re-check the medicines. Please try again.');
            }
            p.processingMs = ocrMs;
        }
        p.editedAt = new Date();
        p.editedByName = who;
        p.reviewNote = null;
        p.reviewedAt = null;
        await p.save();
        res.status(200).json({ success: true, item: summary(p), medicines: p.medicines, riskLevel: p.riskLevel });
    } catch (error) {
        next(error);
    }
};

// @route PATCH /api/prescriptions/:id/suggestions/dismiss  body: { readAs }
// "Not a medicine" on a possible-medicine suggestion.
export const dismissSuggestion = async (req, res, next) => {
    try {
        const p = await Prescription.findOne({ _id: req.params.id, uploadedBy: req.user._id });
        if (!p) {
            res.status(404);
            throw new Error('Prescription not found');
        }
        const readAs = String(req.body.readAs || '');
        p.suggestions = (p.suggestions || []).filter((sg) => sg.readAs !== readAs);
        await p.save();
        res.status(200).json({ success: true, suggestions: p.suggestions });
    } catch (error) {
        next(error);
    }
};

// @route GET /api/prescriptions/engine  (wake / check the ML service)
export const engineStatus = async (req, res) => {
    try {
        const info = await mlHealth();
        res.status(200).json({ success: true, online: true, ...info });
    } catch (error) {
        res.status(200).json({ success: true, online: false, message: error.message });
    }
};
