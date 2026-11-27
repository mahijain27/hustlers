import mongoose from 'mongoose';

const prescriptionSchema = new mongoose.Schema(
    {
        patientName: {
            type: String,
            required: [true, 'Please add a patient name'],
            trim: true,
        },
        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        imagePath: {
            type: String,
            required: [true, 'Please provide an image path'],
        },
        extractedDrugs: {
            type: [String],
            default: [],
        },
        interactionWarnings: {
            type: [String],
            default: [],
        },
        riskScore: {
            type: Number,
            default: null,
        },
        riskLevel: {
            type: String,
            enum: ['low', 'medium', 'high'],
            default: 'low',
        },
        // Full per-medicine output of the ML pipeline (name, dosage, frequency, category…)
        medicines: {
            type: [mongoose.Schema.Types.Mixed],
            default: [],
        },
        // Flagged drug pairs: { drug1, drug2, severity, riskScore, source, description }
        interactions: {
            type: [mongoose.Schema.Types.Mixed],
            default: [],
        },
        ocrText: { type: String, default: '' },
        ocrConfidence: { type: Number, default: null },
        ocrMethod: { type: String, default: null },
        processingMs: { type: Number, default: null },
        // Small preview of the scanned image (data URL), shown on the safety report
        imagePreview: { type: String, default: null },
        reviewStatus: {
            type: String,
            enum: ['pending', 'approved', 'rejected', 'clear'],
            default: 'pending',
            index: true,
        },
        reviewNote: { type: String, default: null },
        reviewedAt: { type: Date, default: null },
        fhir: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
        status: {
            type: String,
            enum: ['uploaded', 'processing', 'analyzed', 'failed'],
            default: 'uploaded',
            index: true,
        },
        errorMessage: {
            type: String,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

const Prescription = mongoose.model('Prescription', prescriptionSchema);
export default Prescription;
