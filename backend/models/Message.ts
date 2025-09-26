import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMessage extends Document {
	convId: string;
	userId: string;
	interactionId?: string;
	role: 'user' | 'assistant' | 'system' | 'tool';
	content: { text?: string; blocks?: any[] };
	toolCall?: { name: string; input: any; output?: any };
	tokens?: { prompt?: number; completion?: number; total?: number };
	chunksDone?: boolean;
	createdAt: Date;
	updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
	{
		convId: { type: String, required: true, index: true },
		userId: { type: String, required: true, index: true },
		interactionId: { type: String },
		role: { type: String, enum: ['user', 'assistant', 'system', 'tool'], required: true },
		content: {
			text: { type: String, default: '' },
			blocks: { type: Array, default: [] },
		},
		toolCall: {
			name: { type: String },
			input: { type: Schema.Types.Mixed },
			output: { type: Schema.Types.Mixed },
		},
		tokens: {
			prompt: { type: Number, default: 0 },
			completion: { type: Number, default: 0 },
			total: { type: Number, default: 0 },
		},
		chunksDone: { type: Boolean, default: true },
	},
	{ timestamps: true }
);

MessageSchema.index({ convId: 1, createdAt: 1 });
MessageSchema.index({ userId: 1, createdAt: -1 });

export const Message: Model<IMessage> =
	(mongoose.models.Message as any) || mongoose.model<IMessage>('Message', MessageSchema);

export default Message; 