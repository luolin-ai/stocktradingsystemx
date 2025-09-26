import mongoose, { Document, Schema } from 'mongoose';

export interface IAnalysisReport extends Document {
  userId: mongoose.Types.ObjectId | string;
  reportId: string;
  title?: string;
  symbol?: string;
  market?: string;
  objectPath: string;
  bucket?: string;
  publicUrl: string;
  size?: number;
  createdAt: Date;
  updatedAt: Date;
}

const analysisReportSchema = new Schema<IAnalysisReport>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  reportId: { type: String, required: true, index: true },
  title: { type: String, trim: true },
  symbol: { type: String, trim: true },
  market: { type: String, trim: true },
  objectPath: { type: String, required: true },
  bucket: { type: String },
  publicUrl: { type: String, required: true },
  size: { type: Number },
}, { timestamps: true });

analysisReportSchema.index({ userId: 1, createdAt: -1 });
analysisReportSchema.index({ userId: 1, reportId: 1 }, { unique: true });

export const AnalysisReport = mongoose.models.AnalysisReport || mongoose.model<IAnalysisReport>('AnalysisReport', analysisReportSchema); 