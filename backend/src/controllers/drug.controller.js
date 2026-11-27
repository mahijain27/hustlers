import { checkDrugList, MlServiceError } from '../services/ml.service.js';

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
