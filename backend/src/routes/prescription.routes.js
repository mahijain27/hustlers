import express from 'express';
import {
    uploadPrescription,
    writePrescription,
    getPrescriptionStatus,
    getPrescriptionReport,
    listPrescriptions,
    searchPrescriptions,
    getStats,
    listPatients,
    reviewPrescription,
    editMedicines,
    dismissSuggestion,
    engineStatus,
} from '../controllers/prescription.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/role.middleware.js';
import { upload } from '../middlewares/upload.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import { validateObjectId } from '../validations/prescription.validation.js';

const router = express.Router();

// Patients may scan their own prescription for a safety check
router.post('/upload', protect, authorize('pharmacist', 'doctor', 'patient'), upload.single('image'), uploadPrescription);
router.post('/write', protect, authorize('doctor'), writePrescription);

router.get('/', protect, listPrescriptions);
router.get('/search', protect, searchPrescriptions);
router.get('/stats', protect, getStats);
router.get('/patients', protect, authorize('doctor', 'pharmacist'), listPatients);
router.get('/engine', protect, engineStatus);

router.patch('/:id/review', protect, authorize('doctor', 'pharmacist'), validateObjectId, validateRequest, reviewPrescription);
router.patch('/:id/suggestions/dismiss', protect, validateObjectId, validateRequest, dismissSuggestion);
router.patch('/:id/medicines', protect, validateObjectId, validateRequest, editMedicines);
router.get('/:id/status', protect, validateObjectId, validateRequest, getPrescriptionStatus);
router.get('/:id/report', protect, validateObjectId, validateRequest, getPrescriptionReport);

export default router;
