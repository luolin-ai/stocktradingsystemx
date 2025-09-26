import mongoose, { Document, Schema } from 'mongoose';

export interface IAIReview extends Document {
  symbol: string;
  lang: string;
  markdown: string;
  shared: boolean;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const aiReviewSchema = new Schema<IAIReview>({
  symbol: { type: String, required: true, index: true },
  lang: { type: String, default: 'zh-Hant-HK', index: true },
  markdown: { type: String, required: true },
  shared: { type: Boolean, default: true },
  createdBy: { type: String },
}, { timestamps: true });

aiReviewSchema.index({ symbol: 1, lang: 1 }, { unique: true });

export const AIReview = mongoose.models.AIReview || mongoose.model<IAIReview>('AIReview', aiReviewSchema); 