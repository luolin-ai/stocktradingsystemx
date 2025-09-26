import mongoose, { Document, Schema } from 'mongoose';

export interface IAIDCF extends Document {
  symbol: string;
  lang: string;
  markdown: string;
  shared: boolean;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const aiDcfSchema = new Schema<IAIDCF>({
  symbol: { type: String, required: true, index: true },
  lang: { type: String, default: 'zh-Hant-HK', index: true },
  markdown: { type: String, required: true },
  shared: { type: Boolean, default: true },
  createdBy: { type: String },
}, { timestamps: true });

aiDcfSchema.index({ symbol: 1, lang: 1 }, { unique: true });

export const AIDCF = mongoose.models.AIDCF || mongoose.model<IAIDCF>('AIDCF', aiDcfSchema); 