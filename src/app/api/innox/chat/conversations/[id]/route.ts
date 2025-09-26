import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../../backend/middleware/database';
import { requireUserId } from '../../../../../../../backend/auth/verify';
import Conversation from '../../../../../../../backend/models/Conversation';
import Message from '../../../../../../../backend/models/Message';
// 修复：修正导入路径拼写错误
import { nfUpdateHistoryTitle, nfDelHistory } from '@/utils/api/nextflowAgent';

export const runtime = 'nodejs';

function extractConvId(url: string): string | null {
	try {
		const u = new URL(url);
		const parts = u.pathname.split('/');
		const idx = parts.findIndex(p => p === 'conversations');
		if (idx >= 0 && parts[idx + 1]) return parts[idx + 1];
		return null;
	} catch { return null; }
}

function isValidObjectId(id: string): boolean {
	return /^[0-9a-fA-F]{24}$/.test(id);
}

export const PATCH = withDatabase({})(async (req: NextRequest) => {
	try {
		const user = await requireUserId(req);
		const userId = String((user as any)?._id || (user as any)?.id || user);
		const convId = extractConvId(req.url);
		if (!convId) return NextResponse.json({ success: false, error: '缺少会话ID' }, { status: 400 });
		if (!isValidObjectId(convId)) return NextResponse.json({ success: false, error: '会话ID格式不正确' }, { status: 400 });
		const body = await req.json().catch(()=>({}));
		let title = String(body?.title ?? '').trim();
		if (!title) return NextResponse.json({ success: false, error: '缺少标题' }, { status: 400 });
		if (title.length > 64) title = title.slice(0, 64);
		const conv = await (Conversation as any).findOne({ _id: convId, userId, status: { $ne: 'deleted' } });
		if (!conv) return NextResponse.json({ success: false, error: '会话不存在' }, { status: 404 });
		conv.title = title;
		await conv.save();
		// 同步到 NextFlow（最佳努力，不影响本地状态）
		(async () => {
			try {
				const appId = process.env.NEXTFLOW_APP_ID || '';
				if (appId) await nfUpdateHistoryTitle({ appId, chatId: String(convId), customTitle: title });
			} catch {}
		})();
		return NextResponse.json({ success: true });
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
});

export const DELETE = withDatabase({})(async (req: NextRequest) => {
	try {
		const userId = String(await requireUserId(req));
		const convId = extractConvId(req.url);
		if (!convId) return NextResponse.json({ success: false, error: '缺少会话ID' }, { status: 400 });
		if (!isValidObjectId(convId)) return NextResponse.json({ success: false, error: '会话ID格式不正确' }, { status: 400 });
		const conv = await (Conversation as any).findOne({ _id: convId, userId, status: { $ne: 'deleted' } });
		if (!conv) return NextResponse.json({ success: false, error: '会话不存在' }, { status: 404 });
		// 删除本地消息与会话
		await (Message as any).deleteMany({ convId });
		await (Conversation as any).deleteOne({ _id: convId });
		// NextFlow 清理（最佳努力）
		(async () => {
			try {
				const appId = process.env.NEXTFLOW_APP_ID || '';
				if (appId) await nfDelHistory({ appId, chatId: String(convId) });
			} catch {}
		})();
		return NextResponse.json({ success: true });
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
}); 