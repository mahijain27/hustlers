import Prescription from '../models/Prescription.model.js';
import DoseLog from '../models/DoseLog.model.js';
import { slotsFor, durationDays, todayKey } from '../utils/schedule.js';

const DAY = 86400000;

/** Active medicines for the logged-in patient, built from prescriptions linked to their email. */
async function activeCourses(user) {
    const rx = await Prescription.find({ patientEmail: user.email, status: 'analyzed' })
        .sort({ createdAt: -1 })
        .limit(50)
        .select('-imagePreview -fhir -ocrText');
    const courses = [];
    const seen = new Set();
    for (const p of rx) {
        for (const m of p.medicines || []) {
            const key = m.name.toLowerCase();
            if (seen.has(key)) continue; // newest prescription wins
            seen.add(key);
            const days = durationDays(m.duration);
            const start = new Date(p.createdAt);
            const end = days ? new Date(start.getTime() + days * DAY) : null;
            courses.push({
                prescriptionId: p._id,
                prescribedOn: p.createdAt,
                prescribedBy: p.uploadedByName,
                name: m.name,
                brand: m.brand || (m.detectedAs && m.detectedAs.toLowerCase() !== m.name.toLowerCase() ? m.detectedAs : null),
                dosage: m.dosage,
                frequency: m.frequency,
                duration: m.duration,
                category: m.category,
                slots: slotsFor(m.frequency),
                endsOn: end,
                daysLeft: end ? Math.max(0, Math.ceil((end - Date.now()) / DAY)) : null,
                active: !end || end > new Date(),
                riskLevel: p.riskLevel,
            });
        }
    }
    return { courses, prescriptions: rx };
}

// @route GET /api/me/overview?tz=330
export const getOverview = async (req, res, next) => {
    try {
        const tz = parseInt(req.query.tz, 10) || 330;
        const today = todayKey(tz);
        const { courses, prescriptions } = await activeCourses(req.user);
        const active = courses.filter((c) => c.active);

        // adherence over the last 7 days (scheduled, non-SOS doses only)
        const since = todayKey(tz - 6 * 24 * 60);
        const logs = await DoseLog.find({ user: req.user._id, date: { $gte: since } });
        const takenToday = logs.filter((l) => l.date === today);
        let scheduled = 0;
        for (let d = 0; d < 7; d++) {
            const day = new Date(Date.now() + tz * 60000 - d * DAY);
            for (const c of active) {
                if (new Date(c.prescribedOn) > day) continue;
                scheduled += c.slots.filter((s) => s !== 'as-needed').length;
            }
        }
        const takenCount = logs.filter((l) => l.slot !== 'as-needed').length;
        const adherence = scheduled ? Math.min(100, Math.round((takenCount / scheduled) * 100)) : null;

        const doseList = [];
        for (const c of active) {
            for (const slot of c.slots) {
                doseList.push({
                    prescriptionId: c.prescriptionId,
                    medicine: c.name,
                    brand: c.brand,
                    dosage: c.dosage,
                    slot,
                    taken: takenToday.some((l) => l.medicine === c.name && l.slot === slot && String(l.prescription) === String(c.prescriptionId)),
                });
            }
        }
        const order = { morning: 0, afternoon: 1, night: 2, 'as-needed': 3 };
        doseList.sort((a, b) => order[a.slot] - order[b.slot]);

        const latest = prescriptions[0];
        res.status(200).json({
            success: true,
            today,
            stats: {
                activeMedicines: active.length,
                adherence,
                dosesToday: doseList.filter((d) => d.slot !== 'as-needed').length,
                takenToday: doseList.filter((d) => d.taken && d.slot !== 'as-needed').length,
                nextDose: doseList.find((d) => !d.taken && d.slot !== 'as-needed') || null,
            },
            medicines: active,
            finished: courses.filter((c) => !c.active),
            doses: doseList,
            latestPrescription: latest
                ? { id: latest._id, createdAt: latest.createdAt, riskLevel: latest.riskLevel, interactions: latest.interactions }
                : null,
            prescriptionsCount: prescriptions.length,
        });
    } catch (error) {
        next(error);
    }
};

// @route POST /api/me/doses  { prescriptionId, medicine, slot, taken, tz }
export const markDose = async (req, res, next) => {
    try {
        const { prescriptionId, medicine, slot, taken } = req.body;
        const tz = parseInt(req.body.tz, 10) || 330;
        if (!prescriptionId || !medicine || !['morning', 'afternoon', 'night', 'as-needed'].includes(slot)) {
            res.status(400);
            throw new Error('prescriptionId, medicine and slot are required');
        }
        const p = await Prescription.findOne({ _id: prescriptionId, patientEmail: req.user.email }).select('_id');
        if (!p) {
            res.status(404);
            throw new Error('Prescription not found');
        }
        const key = { user: req.user._id, prescription: p._id, medicine, slot, date: todayKey(tz) };
        if (taken) {
            await DoseLog.updateOne(key, { $setOnInsert: key }, { upsert: true });
        } else {
            await DoseLog.deleteOne(key);
        }
        res.status(200).json({ success: true, taken: !!taken });
    } catch (error) {
        next(error);
    }
};
