import fs from 'fs/promises';
import logger from '../utils/logger.js';
import { analyzePrescriptionImage, checkDrugList, MlServiceError } from './ml.service.js';
import { buildFHIRMedicationRequest } from '../utils/fhir.builder.js';

const levelFor = (score) => (score >= 70 ? 'high' : score >= 50 ? 'medium' : 'low');

function applyResult(prescription, { medicines, interactions, riskScore, riskLevel }) {
    const names = medicines.map((m) => m.name);
    prescription.medicines = medicines;
    prescription.interactions = interactions;
    prescription.extractedDrugs = names;
    prescription.interactionWarnings = interactions.map(
        (i) => `${i.drug1} + ${i.drug2}: ${i.severity}${i.description ? ` — ${i.description}` : ''}`
    );
    prescription.riskScore = riskScore;
    prescription.riskLevel = riskLevel;
    prescription.fhir = buildFHIRMedicationRequest(prescription.patientName, names);
    prescription.reviewStatus = riskLevel === 'low' ? 'clear' : 'pending';
    prescription.status = 'analyzed';
    prescription.errorMessage = null;
}

function fail(prescription, error) {
    logger.error(`Prescription ${prescription._id} analysis failed: ${error.message}`);
    prescription.status = 'failed';
    prescription.errorMessage =
        error instanceof MlServiceError ? error.message : 'Analysis failed. Please try again with a clearer photo.';
}

/**
 * Scanned photo -> ML pipeline, run INSIDE the request
 * (Vercel stops a function once the response is sent).
 */
export const processPrescription = async (prescription, file) => {
    prescription.status = 'processing';
    await prescription.save();
    try {
        const result = await analyzePrescriptionImage(file.path, file.mimetype);
        applyResult(prescription, {
            medicines: result.medicines || [],
            interactions: result.interactions || [],
            riskScore: result.riskScore ?? 0,
            riskLevel: result.riskLevel || 'low',
        });
        prescription.suggestions = (result.suggestions || []).slice(0, 8);
        prescription.ocrText = result.ocr?.text || '';
        prescription.ocrConfidence = result.ocr?.confidence ?? null;
        prescription.ocrMethod = result.ocr?.method || null;
        prescription.processingMs = result.processingMs ?? null;
    } catch (error) {
        fail(prescription, error);
    } finally {
        await fs.unlink(file.path).catch(() => {});
    }
    await prescription.save();
    return prescription;
};

/**
 * A list of typed medicines -> resolve names + interaction check via the ML service.
 * Used when a doctor writes a prescription and when someone corrects ("Edit medicines")
 * the list the AI read from a scan. `previous` keeps the AI's details for medicines
 * that were kept unchanged; `addedBy` labels the ones a person added.
 */
export const analyseWrittenPrescription = async (prescription, meds, { previous = [], addedBy = 'Written by doctor' } = {}) => {
    try {
        const started = Date.now();
        const res = await checkDrugList(meds.map((m) => m.name));
        const entered = res.enteredAs || {};
        const prevByName = new Map(previous.map((m) => [String(m.name).toLowerCase(), m]));
        // map every resolved generic back to the line that was typed
        const medicines = (res.drugs || []).map((generic) => {
            const typed = entered[generic] || generic;
            const line = meds.find((m) => m.name === typed) || {};
            const old = prevByName.get(generic.toLowerCase()) || prevByName.get(String(typed).toLowerCase());
            return {
                ...(old || {}),
                name: generic,
                detectedAs: old?.detectedAs || typed,
                brand: old?.brand || (typed.toLowerCase() !== generic.toLowerCase() ? typed : null),
                dosage: line.dosage || null,
                frequency: line.frequency || null,
                duration: line.duration || null,
                approved: old ? old.approved !== false : true,
                source: old?.source || addedBy,
            };
        });
        const pairs = res.interactions || [];
        const flagged = pairs
            .filter((p) => p.severity === 'High' || p.severity === 'Moderate')
            .sort((a, b) => b.riskScore - a.riskScore);
        const unapproved = medicines.filter((m) => m.approved === false).length;
        const score = Math.min(100, Math.round(Math.max(0, ...pairs.map((p) => p.riskScore)) * 100) + unapproved * 15);
        applyResult(prescription, { medicines, interactions: flagged, riskScore: score, riskLevel: levelFor(score) });
        const onList = new Set(medicines.flatMap((m) => [m.name, m.brand, m.detectedAs].filter(Boolean).map((x) => String(x).toLowerCase())));
        if (prescription.suggestions?.length) {
            prescription.suggestions = prescription.suggestions.filter(
                (sg) => !(sg.options || []).some((o) => onList.has(String(o.name).toLowerCase()) || (o.generics || []).some((g) => onList.has(String(g).toLowerCase())))
            );
        }
        if (prescription.source !== 'scan') prescription.processingMs = Date.now() - started;
    } catch (error) {
        fail(prescription, error);
    }
    await prescription.save();
    return prescription;
};
