import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../../../backend/middleware/database';
import Conversation from '../../../../../../../../backend/models/Conversation';
import Message from '../../../../../../../../backend/models/Message';
import { requireUserId } from '../../../../../../../../backend/auth/verify';

export const runtime = 'nodejs';

function extractConvId(url: string): string | null {
	try {
		const path = new URL(url).pathname;
		const m = path.match(/\/conversations\/([^/]+)\/messages/i);
		return m ? decodeURIComponent(m[1]) : null;
	} catch { return null; }
}

function isValidObjectId(id: string): boolean {
	return /^[0-9a-fA-F]{24}$/.test(id);
}

export const GET = withDatabase({})(async (req: NextRequest) => {
	try {
		const userId = await requireUserId(req);
		const convId = extractConvId(req.url);
		if (!convId) return NextResponse.json({ success: false, error: '缺少会话ID' }, { status: 400 });
		if (!isValidObjectId(convId)) return NextResponse.json({ success: false, error: '会话ID格式不正确' }, { status: 400 });

		const conv = await (Conversation as any).findOne({ _id: convId, userId, status: { $ne: 'deleted' } }).lean();
		if (!conv) return NextResponse.json({ success: false, error: '会话不存在' }, { status: 404 });

		const { searchParams } = new URL(req.url);
		const limit = Math.min(Math.max(Number(searchParams.get('limit') || '50'), 1), 200);
		const order = (searchParams.get('order') || 'asc').toLowerCase();
		const cursor = searchParams.get('cursor');

		const find: any = { convId, userId };
		if (cursor) {
			const dt = new Date(cursor);
			if (!Number.isNaN(dt.getTime())) {
				find.createdAt = order === 'desc' ? { $lt: dt } : { $gt: dt };
			}
		}

		const items = await (Message as any)
			.find(find)
			.sort({ createdAt: order === 'desc' ? -1 : 1 })
			.limit(limit)
			.lean();
		return NextResponse.json({ success: true, data: { items: items.map((m:any)=>(
			{
				id: String(m._id),
				role: m.role,
				content: m.content,
				createdAt: m.createdAt,
			}
		)) } });
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
});

export const POST = withDatabase({})(async (req: NextRequest) => {
	try {
		const userId = await requireUserId(req);
		const convId = extractConvId(req.url);
		if (!convId) return NextResponse.json({ success: false, error: '缺少会话ID' }, { status: 400 });
		if (!isValidObjectId(convId)) return NextResponse.json({ success: false, error: '会话ID格式不正确' }, { status: 400 });

		const conv = await (Conversation as any).findOne({ _id: convId, userId, status: { $ne: 'deleted' } });
		if (!conv) return NextResponse.json({ success: false, error: '会话不存在' }, { status: 404 });

		const body = await req.json().catch(()=>({}));
		const text = typeof body?.text === 'string' ? body.text : '';
		const role = (body?.role === 'assistant' || body?.role === 'user' || body?.role === 'system' || body?.role === 'tool') ? body.role : 'user';
		if (!text) return NextResponse.json({ success: false, error: '缺少消息内容' }, { status: 400 });

		const now = new Date();
		const doc = new (Message as any)({
			convId,
			userId,
			interactionId: crypto.randomUUID(),
			role,
			content: { text, blocks: [] },
			chunksDone: true,
			createdAt: now,
		});
		await doc.save();

		// 首条用户消息：自动以消息内容命名会话（避免一直显示占位标题）
		try {
			const messageCount = Number((conv as any)?.stats?.messageCount || 0);
			const isUserFirst = role === 'user' && messageCount === 0;
			const titleNow = String((conv as any)?.title || '');
			const isPlaceholder = !titleNow || titleNow === 'Untitled Chat' || titleNow === '新对话' || titleNow === '新聊天' || titleNow === '新對話';
			if (isUserFirst && isPlaceholder) {
				let newTitle = String(text || '').trim();
				if (newTitle.length > 64) newTitle = newTitle.slice(0, 64);
				(conv as any).title = newTitle || 'Untitled Chat';
				await (conv as any).save();
			}
		} catch {}

		await (Conversation as any).updateOne({ _id: convId }, { $set: { lastMessageAt: now }, $inc: { 'stats.messageCount': 1 } });
		return NextResponse.json({ success: true, data: { id: String(doc._id), role: doc.role, content: doc.content, createdAt: doc.createdAt } });
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
}); 