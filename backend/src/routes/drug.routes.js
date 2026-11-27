import express from 'express';
import { verifyInteractions, searchDrugs } from '../controllers/drug.controller.js';
import { protect } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.post('/check', protect, verifyInteractions);
router.get('/search', protect, searchDrugs);

export default router;
