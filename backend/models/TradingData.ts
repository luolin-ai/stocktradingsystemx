import mongoose, { Document, Schema } from 'mongoose';

export interface ITradingData extends Document {
  userId: mongoose.Types.ObjectId;
  symbol: string;
  date: Date;
  time: string;
  quantity: number;
  price: number;
  side: 'buy' | 'sell';
  profit?: number;
  status?: 'win' | 'loss' | 'neutral';
  tags?: string[];
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const tradingDataSchema = new Schema<ITradingData>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  symbol: {
    type: String,
    required: true,
    trim: true,
  },
  date: {
    type: Date,
    required: true,
  },
  time: {
    type: String,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: 0,
  },
  price: {
    type: Number,
    required: true,
    min: 0,
  },
  side: {
    type: String,
    enum: ['buy', 'sell'],
    required: true,
  },
  profit: {
    type: Number,
  },
  status: {
    type: String,
    enum: ['win', 'loss', 'neutral'],
  },
  tags: [{
    type: String,
    trim: true,
  }],
  notes: {
    type: String,
    trim: true,
  },
}, {
  timestamps: true,
});

// 创建索引
tradingDataSchema.index({ userId: 1, date: -1 });
tradingDataSchema.index({ userId: 1, symbol: 1 });
tradingDataSchema.index({ userId: 1, status: 1 });

export const TradingData = mongoose.models.TradingData || mongoose.model<ITradingData>('TradingData', tradingDataSchema); 