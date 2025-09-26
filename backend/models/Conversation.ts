import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IConversation extends Document {
	userId: string;
	title: string;
	participants: string[];
	lastMessageAt: Date;
	status: 'active' | 'archived' | 'deleted';
	stats: { messageCount: number; tokenUsed?: number };
	flags: { webSearchEnabled?: boolean; hasFiles?: boolean };
	createdAt: Date;
	updatedAt: Date;
}

const ConversationSchema = new Schema<IConversation>(
	{
		userId: { type: String, required: true, index: true },
		title: { type: String, default: '新对话' },
		participants: { type: [String] as unknown as any, default: [] },
		lastMessageAt: { type: Date, default: () => new Date(), index: true },
		status: { type: String, enum: ['active', 'archived', 'deleted'], default: 'active', index: true },
		stats: {
			messageCount: { type: Number, default: 0 },
			tokenUsed: { type: Number, default: 0 },
		},
		flags: {
			webSearchEnabled: { type: Boolean, default: false },
			hasFiles: { type: Boolean, default: false },
		},
	},
	{ timestamps: true }
);

ConversationSchema.index({ userId: 1, lastMessageAt: -1 });
ConversationSchema.index({ userId: 1, updatedAt: -1 });

export const Conversation: Model<IConversation> =
	(mongoose.models.Conversation as any) || mongoose.model<IConversation>('Conversation', ConversationSchema);

export default Conversation; 