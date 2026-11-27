import fs from 'fs/promises';
import mongoose from 'mongoose';
import Prescription from '../models/Prescription.model.js';
import { processPrescription } from '../services/prescription.processor.js';
import { mlHealth } from '../services/ml.service.js';

const MAX_PREVIEW_BYTES = 1.5 * 1024 * 1024;

const summary = (p) => ({
    id: p._id,
    patientName: p.patientName,
    createdAt: p.createdAt,
    status: p.status,
    riskScore: p.riskScore,
    riskLevel: p.riskLevel,
    reviewStatus: p.reviewStatus,
    medicines: (p.medicines || []).map((m) => m.name),
    interactions: p.interactions || [],
    errorMessage: p.errorMessage,
});

// @desc    Upload prescription image and analyse it with the ML pipeline
// @route   POST /api/prescriptions/upload
// @access  Private/Pharmacist, Doctor
export const uploadPrescription = async (req, res, next) => {
    try {
        const { patientName } = req.body;

        if (!patientName) {
            res.status(400);
            throw new Error('Please provide the patient name');
        }
        if (!req.file) {
            res.status(400);
            throw new Error('Please upload an image file');
        }

        let imagePreview = null;
        if (req.file.size <= MAX_PREVIEW_BYTES) {
            const buf = await fs.readFile(req.file.path);
            imagePreview = `data:${req.file.mimetype};base64,${buf.toString('base64')}`;
        }

        const prescription = await Prescription.create({
            patientName,
            uploadedBy: req.user._id,
            imagePath: req.file.originalname || req.file.filename,
            imagePreview,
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

// @desc    Poll status of a prescription analysis
// @route   GET /api/prescriptions/:id/status
export const getPrescriptionStatus = async (req, res, next) => {
    try {
        const prescription = await Prescription.findById(req.params.id).select('status errorMessage');
        if (!prescription) {
            res.status(404);
            throw new Error('Prescription not found');
        }
        res.status(200).json({
            success: true,
            prescriptionId: prescription._id,
            status: prescription.status,
            errorMessage: prescription.errorMessage,
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Full safety report
// @route   GET /api/prescriptions/:id/report
export const getPrescriptionReport = async (req, res, next) => {
    try {
        const prescription = await Prescription.findById(req.params.id);
        if (!prescription) {
            res.status(404);
            throw new Error('Prescription not found');
        }
        if (prescription.status !== 'analyzed') {
            res.status(400);
            throw new Error(prescription.errorMessage || `Report not ready. Current status: ${prescription.status}`);
        }
        res.status(200).json({
            success: true,
            _id: prescription._id,
            patientName: prescription.patientName,
            extractedDrugs: prescription.extractedDrugs,
            interactionWarnings: prescription.interactionWarnings,
            medicines: prescription.medicines,
            interactions: prescription.interactions,
            riskScore: prescription.riskScore,
            riskLevel: prescription.riskLevel,
            ocrText: prescription.ocrText,
            ocrConfidence: prescription.ocrConfidence,
            ocrMethod: prescription.ocrMethod,
            processingMs: prescription.processingMs,
            imagePreview: prescription.imagePreview,
            reviewStatus: prescription.reviewStatus,
            reviewNote: prescription.reviewNote,
            reviewedAt: prescription.reviewedAt,
            fhir: prescription.fhir,
            createdAt: prescription.createdAt,
        });
    } catch (error) {
        next(error);
    }
};

// @desc    List my prescriptions (newest first)
// @route   GET /api/prescriptions?limit=20
export const listPrescriptions = async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
        const items = await Prescription.find({ uploadedBy: req.user._id })
            .sort({ createdAt: -1 })
            .limit(limit)
            .select('-imagePreview -fhir -ocrText');
        res.status(200).json({ success: true, items: items.map(summary) });
    } catch (error) {
        next(error);
    }
};

// @desc    Dashboard numbers + open alerts
// @route   GET /api/prescriptions/stats
export const getStats = async (req, res, next) => {
    try {
        const uid = new mongoose.Types.ObjectId(req.user._id);
        const [agg] = await Prescription.aggregate([
            { $match: { uploadedBy: uid } },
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
                },
            },
        ]);

        const open = await Prescription.find({
            uploadedBy: req.user._id,
            status: 'analyzed',
            reviewStatus: 'pending',
            riskLevel: { $in: ['high', 'medium'] },
        })
            .sort({ riskScore: -1, createdAt: -1 })
            .limit(5)
            .select('-imagePreview -fhir -ocrText');

        res.status(200).json({
            success: true,
            stats: {
                totalScans: agg?.total || 0,
                highRiskAlerts: agg?.highRisk || 0,
                pendingReviews: agg?.pending || 0,
                ocrAccuracy: agg?.avgOcr != null ? Math.round(agg.avgOcr * 1000) / 10 : null,
                failed: agg?.failed || 0,
            },
            alerts: open.map(summary),
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Pharmacist decision on a flagged prescription
// @route   PATCH /api/prescriptions/:id/review   { decision: 'approved'|'rejected', note }
export const reviewPrescription = async (req, res, next) => {
    try {
        const { decision, note } = req.body;
        if (!['approved', 'rejected', 'pending'].includes(decision)) {
            res.status(400);
            throw new Error("decision must be 'approved', 'rejected' or 'pending'");
        }
        const prescription = await Prescription.findOne({ _id: req.params.id, uploadedBy: req.user._id });
        if (!prescription) {
            res.status(404);
            throw new Error('Prescription not found');
        }
        prescription.reviewStatus = decision;
        prescription.reviewNote = note || null;
        prescription.reviewedAt = decision === 'pending' ? null : new Date();
        await prescription.save();
        res.status(200).json({ success: true, item: summary(prescription) });
    } catch (error) {
        next(error);
    }
};

// @desc    Wake / check the ML service
// @route   GET /api/prescriptions/engine
export const engineStatus = async (req, res) => {
    try {
        const info = await mlHealth();
        res.status(200).json({ success: true, online: true, ...info });
    } catch (error) {
        res.status(200).json({ success: true, online: false, message: error.message });
    }
};
