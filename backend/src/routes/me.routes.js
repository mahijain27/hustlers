import express from 'express';
import { getOverview, markDose } from '../controllers/patientPortal.controller.js';
import { getNotifications } from '../controllers/notification.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/role.middleware.js';

const router = express.Router();

router.get('/notifications', protect, getNotifications);
router.get('/overview', protect, authorize('patient'), getOverview);
router.post('/doses', protect, authorize('patient'), markDose);

export default router;
