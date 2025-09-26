import mongoose, { Document, Schema } from 'mongoose';

export interface IAnalysisJob extends Document {
  userId: mongoose.Types.ObjectId | string;
  jobId: string;
  symbol?: string;
  prompt: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed';
  progress?: number; // 0-100
  step?: string; // planner/research/analytics/risk/merge/writer/review/publish
  error?: string;
  startedAt?: Date;
  finishedAt?: Date;
  reportId?: string; // 对应 AnalysisReport.reportId
  createdAt: Date;
  updatedAt: Date;
}

const analysisJobSchema = new Schema<IAnalysisJob>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  jobId: { type: String, required: true, index: true },
  symbol: { type: String, trim: true },
  prompt: { type: String, required: true },
  status: { type: String, enum: ['queued','running','succeeded','failed'], default: 'queued', index: true },
  progress: { type: Number, default: 0 },
  step: { type: String, trim: true },
  error: { type: String },
  startedAt: { type: Date },
  finishedAt: { type: Date },
  reportId: { type: String, trim: true }
}, { timestamps: true });

analysisJobSchema.index({ userId: 1, jobId: 1 }, { unique: true });
analysisJobSchema.index({ userId: 1, createdAt: -1 });

export const AnalysisJob = mongoose.models.AnalysisJob || mongoose.model<IAnalysisJob>('AnalysisJob', analysisJobSchema); 