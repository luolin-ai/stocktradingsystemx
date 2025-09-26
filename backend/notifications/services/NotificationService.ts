import NotificationSettings, { INotificationSettings } from '../models/NotificationSettings';
import { Types } from 'mongoose';

const toObjectId = (v: string | any) => (typeof v === 'string' ? new (Types as any).ObjectId(v) : v);

export default class NotificationService {
	static async getUserSettings(userId: string | any): Promise<INotificationSettings> {
		const id = toObjectId(userId);
		let doc = await (NotificationSettings as any).findOne({ userId: id });
		if (!doc) {
			doc = await (NotificationSettings as any).create({ userId: id });
		}
		return doc as INotificationSettings;
	}

	static async updateUserSettings(userId: string, payload: Partial<Pick<INotificationSettings, 'email' | 'push' | 'sms'>>): Promise<INotificationSettings> {
		const id = toObjectId(userId);
		const doc = await (NotificationSettings as any).findOneAndUpdate(
			{ userId: id },
			{ $set: { ...payload } },
			{ new: true, upsert: true }
		);
		return doc as INotificationSettings;
	}
} 