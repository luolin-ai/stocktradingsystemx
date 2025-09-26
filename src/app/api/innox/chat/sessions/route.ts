import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../backend/middleware/database';
import ChatSession from '../../../../../../backend/models/ChatSession';
import { requireUser } from '../../../../../../backend/auth/verify';

export const GET = withDatabase({})(async (req: NextRequest) => {
	try {
		const user = await requireUser(req);
		const userId = String(user._id || user.id);

		const { searchParams } = new URL(req.url);
		const limit = Math.min(Math.max(Number(searchParams.get('limit') || '50'), 1), 200);
		// 简化：按 updatedAt 倒序取前 N 条
		const sessions = await (ChatSession as any)
			.find({ userId })
			.sort({ updatedAt: -1 })
			.limit(limit)
			.lean();

		const items = sessions.map((s: any) => ({
			id: String(s._id),
			title: s.title || '新对话',
			messageCount: Array.isArray(s.messages) ? s.messages.length : 0,
			lastMessageAt: Array.isArray(s.messages) && s.messages.length ? (s.messages[s.messages.length - 1].createdAt || s.updatedAt || s.createdAt) : (s.updatedAt || s.createdAt),
			createdAt: s.createdAt,
			updatedAt: s.updatedAt,
		}));
		return NextResponse.json({ success: true, data: { items } });
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
});

export const POST = withDatabase({})(async (req: NextRequest) => {
	try {
		const user = await requireUser(req);
		const userId = String(user._id || user.id);

		const body = await req.json().catch(() => ({}));
		const title = typeof body?.title === 'string' ? body.title : '新对话';
		const doc = new (ChatSession as any)({ userId, title, messages: [] });
		await doc.save();
		return NextResponse.json({ success: true, data: { sessionId: String(doc._id), title: doc.title, status: 'active', lastMessageAt: doc.createdAt, messageCount: 0 } });
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
}); 