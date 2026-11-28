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
        // Optional link to the patient's RxGuard account (shows in the patient portal)
        patientEmail: {
            type: String,
            trim: true,
            lowercase: true,
            default: null,
            index: true,
        },
        // 'scan' = photo read by the ML pipeline, 'written' = typed by a doctor
        source: {
            type: String,
            enum: ['scan', 'written'],
            default: 'scan',
        },
        uploadedByRole: { type: String, default: null },
        uploadedByName: { type: String, default: null },
        doctorNotes: { type: String, default: null },
        imagePath: {
            type: String,
            default: null,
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
        // Human-in-the-loop correction of the AI's medicine list
        editedAt: { type: Date, default: null },
        // "Possible medicines" the AI read but did not add by itself (pharmacist confirms)
        suggestions: {
            type: [
                {
                    _id: false,
                    readAs: String,
                    line: String,
                    score: Number,
                    options: [{ _id: false, name: String, generics: [String], score: Number }],
                },
            ],
            default: [],
        },
        editedByName: { type: String, default: null },
        aiMedicines: { type: [String], default: undefined }, // what the AI found before the first edit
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
