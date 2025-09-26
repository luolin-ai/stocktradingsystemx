import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../backend/middleware/database';
import NotificationService from '../../../../../backend/notifications/services/NotificationService';
import { requireUserId } from '../../../../../backend/auth/verify';

async function getHandler(req: NextRequest) {
	const userId = await requireUserId(req);
	const settings = await NotificationService.getUserSettings(userId);
	return NextResponse.json({ success: true, data: { settings } });
}

async function putHandler(req: NextRequest) {
	const userId = await requireUserId(req);
	const body = await req.json();
	const updated = await NotificationService.updateUserSettings(userId, {
		email: !!body?.email,
		push: !!body?.push,
		sms: !!body?.sms,
	});
	return NextResponse.json({ success: true, data: { settings: updated } });
}

export const GET = withDatabase({})(getHandler);
export const PUT = withDatabase({})(putHandler); 