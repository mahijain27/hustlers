import { checkDrugList, searchMedicines, MlServiceError } from '../services/ml.service.js';

// @desc    Check drug interactions with the ML service (DB lookup + XGBoost)
// @route   POST /api/drugs/check   { drugs: ["Warfarin", "Aspirin"] }
export const verifyInteractions = async (req, res, next) => {
    try {
        const { drugs } = req.body;
        if (!drugs || !Array.isArray(drugs) || drugs.length < 2) {
            res.status(400);
            throw new Error('Please provide at least two drug names');
        }
        const result = await checkDrugList(drugs.map(String).slice(0, 10));
        res.status(200).json({ success: true, data: result });
    } catch (error) {
        if (error instanceof MlServiceError) {
            res.status(503);
        }
        next(error);
    }
};

// @desc    Medicine name suggestions (generics + 2.5 lakh Indian brands)
// @route   GET /api/drugs/search?q=pan
export const searchDrugs = async (req, res, next) => {
    try {
        const q = String(req.query.q || '').trim();
        if (q.length < 2) return res.status(200).json({ success: true, results: [] });
        const data = await searchMedicines(q, Math.min(parseInt(req.query.limit, 10) || 8, 20));
        res.status(200).json({ success: true, results: data.results || [] });
    } catch (error) {
        if (error instanceof MlServiceError) res.status(503);
        next(error);
    }
};
