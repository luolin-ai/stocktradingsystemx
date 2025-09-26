import mongoose, { Document, Schema } from 'mongoose';

export interface ITradingImport extends Document {
  userId: mongoose.Types.ObjectId | string;
  importId: string; // uuid/timestamp key
  filename?: string;
  size?: number;
  status?: 'processing' | 'succeeded' | 'failed';
  error?: string;
  account?: any;
  statement?: any;
  portfolioSummary?: any;
  fundsFlow?: any;
  totalsByCcy?: Record<string, number>;
  payload?: any; // 原始解析结果（裁剪/脱敏可按需处理）
  analysis?: any; // 服务端分析结果缓存
  stats?: {
    totalTrades: number;
    wins: number;
    losses: number;
    winRate: number;
    pnlUSD: number;
    totalFees: number;
  };
  aiReview?: { content: string; createdAt: Date };
  createdAt: Date;
  updatedAt: Date;
}

const tradingImportSchema = new Schema<ITradingImport>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  importId: { type: String, required: true, index: true },
  filename: { type: String },
  size: { type: Number },
  status: { type: String, enum: ['processing','succeeded','failed'], default: 'succeeded' },
  error: { type: String },
  account: { type: Schema.Types.Mixed },
  statement: { type: Schema.Types.Mixed },
  portfolioSummary: { type: Schema.Types.Mixed },
  fundsFlow: { type: Schema.Types.Mixed },
  totalsByCcy: { type: Schema.Types.Mixed },
  payload: { type: Schema.Types.Mixed },
  analysis: { type: Schema.Types.Mixed },
  stats: { type: Schema.Types.Mixed },
  aiReview: { type: Schema.Types.Mixed },
}, { timestamps: true });

tradingImportSchema.index({ userId: 1, importId: 1 }, { unique: true });

export const TradingImport = mongoose.models.TradingImport || mongoose.model<ITradingImport>('TradingImport', tradingImportSchema); 