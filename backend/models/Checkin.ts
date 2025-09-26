import mongoose, { Document, Schema } from 'mongoose';

export interface ICheckin extends Document {
	userId: string;
	lastDateKey?: string; // e.g., 2025-08-22 (TZ-adjusted)
	streak: number;
	points: number;
	history: Array<{ dateKey: string; points: number; ts: Date }>; 
	createdAt: Date;
	updatedAt: Date;
}

const CheckinSchema = new Schema<ICheckin>({
	userId: { type: String, required: true, index: true, unique: true },
	lastDateKey: { type: String },
	streak: { type: Number, default: 0 },
	points: { type: Number, default: 0 },
	history: [
		{ dateKey: { type: String, required: true }, points: { type: Number, default: 0 }, ts: { type: Date, default: Date.now } }
	]
}, { timestamps: true });

export const Checkin = mongoose.models.Checkin || mongoose.model<ICheckin>('Checkin', CheckinSchema);
export default Checkin; 