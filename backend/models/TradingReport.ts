import mongoose, { Document, Schema } from 'mongoose';

export interface ITradingReport extends Document {
  userId: mongoose.Types.ObjectId;
  reportId: string; // uuid or timestamp key
  title?: string;
  range?: { from?: Date; to?: Date };
  filters?: { symbols?: string[] };
  objectPath: string; // minio object path
  bucket?: string;
  publicUrl: string;
  size?: number; // bytes
  createdAt: Date;
  updatedAt: Date;
}

const tradingReportSchema = new Schema<ITradingReport>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  reportId: { type: String, required: true, index: true },
  title: { type: String, trim: true },
  range: {
    from: { type: Date },
    to: { type: Date }
  },
  filters: {
    symbols: [{ type: String, trim: true }]
  },
  objectPath: { type: String, required: true },
  bucket: { type: String },
  publicUrl: { type: String, required: true },
  size: { type: Number },
}, { timestamps: true });

tradingReportSchema.index({ userId: 1, createdAt: -1 });
tradingReportSchema.index({ userId: 1, reportId: 1 }, { unique: true });

export const TradingReport = mongoose.models.TradingReport || mongoose.model<ITradingReport>('TradingReport', tradingReportSchema); 