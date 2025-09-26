import mongoose, { Document, Schema } from 'mongoose';

export const NotificationSettingsCollectionName = 'NotificationSettings';

export interface INotificationSettings extends Document {
	userId: Schema.Types.ObjectId;
	email: boolean;
	push: boolean;
	sms: boolean;
	updatedAt: Date;
}

const NotificationSettingsSchema = new Schema({
	userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true, unique: true },
	email: { type: Boolean, default: false },
	push: { type: Boolean, default: false },
	sms: { type: Boolean, default: false }
}, { timestamps: { createdAt: false, updatedAt: true } });

// 移除重复索引创建，依赖字段定义中的 index/unique

export const NotificationSettings = mongoose.models[NotificationSettingsCollectionName]
	|| mongoose.model<INotificationSettings>(NotificationSettingsCollectionName, NotificationSettingsSchema);

export default NotificationSettings; 