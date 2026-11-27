import mongoose from 'mongoose';

// One row = the patient ticked "taken" for one medicine, one slot, one day
const doseLogSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        prescription: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', required: true },
        medicine: { type: String, required: true },
        slot: { type: String, enum: ['morning', 'afternoon', 'night', 'as-needed'], required: true },
        date: { type: String, required: true }, // YYYY-MM-DD in the patient's local time
    },
    { timestamps: true }
);

doseLogSchema.index({ user: 1, prescription: 1, medicine: 1, slot: 1, date: 1 }, { unique: true });

const DoseLog = mongoose.model('DoseLog', doseLogSchema);
export default DoseLog;
