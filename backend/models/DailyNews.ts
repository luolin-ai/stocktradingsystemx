import mongoose, { Document, Schema } from 'mongoose';

export interface INewsItem {
	title: string;
	text: string;
	time: Date;
	url?: string | null;
	important?: string;
	tag?: string;
	provider?: string;
}

export interface IDailyNews extends Document {
	date: string; // YYYY-MM-DD
	tag: string;  // 美股/港股/A股
	items: INewsItem[];
	createdAt: Date;
	updatedAt: Date;
}

const newsItemSchema = new Schema({
	title: String,
	text: String,
	time: Date,
	url: String,
	important: String,
	tag: String,
	provider: String,
});

const dailyNewsSchema = new Schema({
	date: { type: String, required: true, index: true },
	tag: { type: String, required: true },
	items: [newsItemSchema],
}, { timestamps: true });

(dailyNewsSchema as any).index({ date: 1, tag: 1 }, { unique: true });

export const DailyNews = (mongoose.models.DailyNews as any) || mongoose.model('DailyNews', dailyNewsSchema);
export default DailyNews as any; 