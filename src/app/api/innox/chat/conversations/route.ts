import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../backend/middleware/database';
import { requireUserId } from '../../../../../../backend/auth/verify';
import Conversation from '../../../../../../backend/models/Conversation';
import ChatSession from '../../../../../../backend/models/ChatSession';
import Message from '../../../../../../backend/models/Message';

export const runtime = 'nodejs';

export const GET = withDatabase({})(async (req: NextRequest) => {
	try {
		const userId = await requireUserId(req);
		const { searchParams } = new URL(req.url);
		const limit = Math.min(Math.max(Number(searchParams.get('limit') || '50'), 1), 200);

		// 一次性迁移：若当前用户在 Conversation 中没有数据，但在 ChatSession 有旧数据，则迁移
		try {
			const convCount = await (Conversation as any).countDocuments({ userId, status: { $ne: 'deleted' } });
			if (convCount === 0) {
				const sessions = await (ChatSession as any).find({ userId }).sort({ updatedAt: -1 }).lean();
				if (Array.isArray(sessions) && sessions.length) {
					for (const s of sessions) {
						const messageCount = Array.isArray(s?.messages) ? s.messages.length : 0;
						const lastAt = (messageCount ? (s.messages[messageCount - 1]?.createdAt) : undefined) || s?.updatedAt || s?.createdAt || new Date();
						const doc = new (Conversation as any)({
							userId,
							title: (s as any)?.title || '新对话',
							participants: [userId],
							lastMessageAt: lastAt,
							status: 'active',
							stats: { messageCount, tokenUsed: 0 },
							flags: { webSearchEnabled: false, hasFiles: false },
							createdAt: s?.createdAt,
							updatedAt: s?.updatedAt,
						});
						await doc.save();
						if (messageCount) {
							const bulk = (s.messages as any[]).map((m: any) => ({
								convId: String(doc._id),
								userId,
								role: m.role,
								content: { text: m.content },
								createdAt: m?.createdAt || s?.createdAt || new Date(),
								updatedAt: m?.createdAt || s?.createdAt || new Date(),
							}));
							if (bulk.length) await (Message as any).insertMany(bulk);
						}
					}
				}
			}
		} catch {}

		const items = await (Conversation as any)
			.find({ userId, status: { $ne: 'deleted' } })
			.sort({ lastMessageAt: -1 })
			.limit(limit)
			.select({ title: 1, lastMessageAt: 1, status: 1, stats: 1, createdAt: 1, updatedAt: 1 })
			.lean();
		return NextResponse.json({ success: true, data: { items: items.map((c:any)=>({ id: String(c._id), ...c })) } });
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
});

export const POST = withDatabase({})(async (req: NextRequest) => {
	try {
		const userId = await requireUserId(req);
		const body = await req.json().catch(() => ({}));
		const now = new Date();
		const title = typeof body?.title === 'string' ? body.title.trim() || 'Untitled Chat' : 'Untitled Chat';
		const doc = new (Conversation as any)({
			userId,
			title,
			participants: [userId],
			lastMessageAt: now,
			status: 'active',
			stats: { messageCount: 0, tokenUsed: 0 },
			flags: { webSearchEnabled: false, hasFiles: false },
		});
		await doc.save();
		return NextResponse.json({ success: true, data: { id: String(doc._id) } });
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
}); 