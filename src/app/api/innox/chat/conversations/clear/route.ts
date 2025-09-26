import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../../backend/middleware/database';
import { requireUserId } from '../../../../../../../backend/auth/verify';
import Conversation from '../../../../../../../backend/models/Conversation';
import Message from '../../../../../../../backend/models/Message';
import { nfClearHistories } from '@/utils/api/nextflowAgent';

export const runtime = 'nodejs';

export const DELETE = withDatabase({})(async (req: NextRequest) => {
	try {
		const userId = String(await requireUserId(req));
		// 找到该用户所有会话ID
		const convs = await (Conversation as any).find({ userId }).select({ _id: 1 }).lean();
		const ids = (convs || []).map((c: any) => String(c._id));
		if (ids.length) {
			await (Message as any).deleteMany({ convId: { $in: ids } });
			await (Conversation as any).deleteMany({ _id: { $in: ids } });
		}
		// NextFlow 清空（最佳努力）
		(async () => {
			try {
				const appId = process.env.NEXTFLOW_APP_ID || '';
				if (appId) await nfClearHistories({ appId });
			} catch {}
		})();
		return NextResponse.json({ success: true });
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
}); 