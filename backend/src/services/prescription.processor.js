import fs from 'fs/promises';
import logger from '../utils/logger.js';
import { analyzePrescriptionImage, MlServiceError } from './ml.service.js';
import { buildFHIRMedicationRequest } from '../utils/fhir.builder.js';

/**
 * Runs the ML pipeline for a prescription INSIDE the request.
 * (Vercel stops a function once the response is sent, so the old
 * fire-and-forget background job never finished there.)
 */
export const processPrescription = async (prescription, file) => {
    prescription.status = 'processing';
    await prescription.save();

    try {
        const result = await analyzePrescriptionImage(file.path, file.mimetype);

        const names = (result.medicines || []).map((m) => m.name);
        prescription.medicines = result.medicines || [];
        prescription.interactions = result.interactions || [];
        prescription.extractedDrugs = names;
        prescription.interactionWarnings = (result.interactions || []).map(
            (i) => `${i.drug1} + ${i.drug2}: ${i.severity}${i.description ? ` — ${i.description}` : ''}`
        );
        prescription.riskScore = result.riskScore ?? 0;
        prescription.riskLevel = result.riskLevel || 'low';
        prescription.ocrText = result.ocr?.text || '';
        prescription.ocrConfidence = result.ocr?.confidence ?? null;
        prescription.ocrMethod = result.ocr?.method || null;
        prescription.processingMs = result.processingMs ?? null;
        prescription.fhir = buildFHIRMedicationRequest(prescription.patientName, names);
        prescription.reviewStatus = prescription.riskLevel === 'low' ? 'clear' : 'pending';
        prescription.status = 'analyzed';
        prescription.errorMessage = null;
    } catch (error) {
        logger.error(`Prescription ${prescription._id} analysis failed: ${error.message}`);
        prescription.status = 'failed';
        prescription.errorMessage =
            error instanceof MlServiceError ? error.message : 'Analysis failed. Please try again with a clearer photo.';
    } finally {
        await fs.unlink(file.path).catch(() => {});
    }

    await prescription.save();
    return prescription;
};
