export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/../backend/common/database';
import { AIDCF } from '@/../backend/models/AIDCF';

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = new URL(req.url);
		const q = String(searchParams.get('q') || '').trim().toUpperCase();
		const page = Math.max(1, Number(searchParams.get('page') || 1));
		const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 20)));
		const lang = 'zh-Hant-HK';

		await connectDB();

		const filter: any = { lang };
		if (q) {
			// 符号前缀匹配（已统一为 NNNN:HK）
			filter.symbol = { $regex: `^${q.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}`, $options: 'i' };
		}

		const total = await (AIDCF as any).countDocuments(filter);
		const rows = await (AIDCF as any)
			.find(filter)
			.sort({ updatedAt: -1 })
			.skip((page - 1) * pageSize)
			.limit(pageSize)
			.select({ symbol: 1, lang: 1, createdAt: 1, updatedAt: 1, createdBy: 1 })
			.lean();

		return NextResponse.json({ success: true, data: rows || [], total, page, pageSize });
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 