import Prescription from '../models/Prescription.model.js';
import DoseLog from '../models/DoseLog.model.js';
import { slotsFor, todayKey } from '../utils/schedule.js';

const WEEK = 7 * 86400000;

/**
 * Notifications are worked out from live data (nothing extra stored):
 *  pharmacist/doctor — risky prescriptions still waiting for a decision, failed scans
 *  patient           — new prescriptions linked to them, risky combinations, doses due today
 * Read/unread state is kept in the browser.
 */
// @route GET /api/notifications?tz=330
export const getNotifications = async (req, res, next) => {
    try {
        const items = [];
        const u = req.user;
        if (u.role === 'patient') {
            const recent = await Prescription.find({ patientEmail: u.email, status: 'analyzed', createdAt: { $gte: new Date(Date.now() - 4 * WEEK) } })
                .sort({ createdAt: -1 })
                .limit(10)
                .select('patientName createdAt riskLevel interactions uploadedByName medicines');
            for (const p of recent) {
                const top = (p.interactions || [])[0];
                if (top && p.riskLevel !== 'low') {
                    items.push({
                        id: `risk-${p._id}`, kind: 'danger', time: p.createdAt, link: { to: 'report', id: p._id },
                        title: `${top.severity} interaction: ${top.drug1} + ${top.drug2}`,
                        body: 'Talk to your doctor or pharmacist before taking these together.',
                    });
                }
                items.push({
                    id: `new-${p._id}`, kind: 'info', time: p.createdAt, link: { to: 'report', id: p._id },
                    title: 'New prescription added',
                    body: `${(p.medicines || []).map((m) => m.name).join(', ') || 'No medicines read'}${p.uploadedByName ? ` · by ${p.uploadedByName}` : ''}`,
                });
            }
            // doses still due today
            const tz = parseInt(req.query.tz, 10) || 330;
            const today = todayKey(tz);
            const taken = await DoseLog.countDocuments({ user: u._id, date: today, slot: { $ne: 'as-needed' } });
            const due = recent.slice(0, 5).reduce(
                (n, p) => n + (p.medicines || []).reduce((k, m) => k + slotsFor(m.frequency).filter((s) => s !== 'as-needed').length, 0),
                0
            );
            if (due > taken) {
                items.unshift({
                    id: `doses-${today}`, kind: 'warning', time: new Date(), link: { to: 'schedule' },
                    title: `${due - taken} dose${due - taken === 1 ? '' : 's'} left today`,
                    body: 'Open your schedule to mark them as taken.',
                });
            }
        } else {
            const pending = await Prescription.find({ uploadedBy: u._id, status: 'analyzed', reviewStatus: 'pending' })
                .sort({ createdAt: -1 })
                .limit(15)
                .select('patientName createdAt riskLevel interactions');
            for (const p of pending) {
                const top = (p.interactions || [])[0];
                items.push({
                    id: `review-${p._id}`, kind: p.riskLevel === 'high' ? 'danger' : 'warning', time: p.createdAt,
                    link: { to: 'report', id: p._id },
                    title: top ? `${top.severity} interaction for ${p.patientName}` : `Review needed for ${p.patientName}`,
                    body: top ? `${top.drug1} + ${top.drug2}${top.description ? ` — ${top.description}` : ''}` : 'Open the safety report to approve or reject.',
                });
            }
            const failed = await Prescription.find({ uploadedBy: u._id, status: 'failed', createdAt: { $gte: new Date(Date.now() - WEEK) } })
                .sort({ createdAt: -1 })
                .limit(5)
                .select('patientName createdAt errorMessage');
            for (const p of failed) {
                items.push({
                    id: `failed-${p._id}`, kind: 'info', time: p.createdAt, link: { to: 'scan' },
                    title: `Scan failed for ${p.patientName}`, body: p.errorMessage || 'Please try again.',
                });
            }
        }
        items.sort((a, b) => new Date(b.time) - new Date(a.time));
        res.status(200).json({ success: true, items: items.slice(0, 20) });
    } catch (error) {
        next(error);
    }
};
