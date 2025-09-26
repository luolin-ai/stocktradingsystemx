import mongoose, { Document, Schema } from 'mongoose';

export interface IChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  createdAt?: Date;
}

export interface IChatSession extends Document {
  userId: string;
  title?: string;
  messages: IChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const chatMessageSchema = new Schema({
  role: { type: String, enum: ['system', 'user', 'assistant'], required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

const chatSessionSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String },
    messages: [chatMessageSchema],
  },
  { timestamps: true }
);

export const ChatSession =
  (mongoose.models.ChatSession as any) || mongoose.model('ChatSession', chatSessionSchema);

export default ChatSession as any; 