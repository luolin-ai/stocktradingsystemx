import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
	const { searchParams } = new URL(req.url);
	const page = Math.max(1, Number(searchParams.get('page') || 1));
	const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') || 10)));
	const q = String(searchParams.get('q') || '').trim();
	const from = searchParams.get('from');
	const to = searchParams.get('to');
	const sortField = searchParams.get('sort') || 'createdAt';
	const sortOrder = (searchParams.get('order') || 'desc').toLowerCase() === 'asc' ? 1 : -1;
	try {
		const userId = await requireUserId(req);
		await connectDB();
		const cond: any = { userId };
		if (q) cond.filename = { $regex: q, $options: 'i' };
		if (from || to) {
			cond.createdAt = {};
			if (from) cond.createdAt.$gte = new Date(from);
			if (to) cond.createdAt.$lte = new Date(to);
		}
		const total = await (TradingImport as any).countDocuments(cond);
		const list = await (TradingImport as any)
			.find(cond, { _id: 0, importId: 1, filename: 1, size: 1, stats: 1, createdAt: 1, aiReview: 1 })
			.sort({ [sortField]: sortOrder })
			.skip((page - 1) * limit)
			.limit(limit)
			.lean();
		// 仅返回 aiReview 是否存在的布尔值，避免传输长文本
		const safe = list.map((it: any)=> ({ ...it, hasAiReview: !!(it?.aiReview?.content) , aiReview: undefined }));
		return NextResponse.json({ success: true, page, limit, total, list: safe });
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 