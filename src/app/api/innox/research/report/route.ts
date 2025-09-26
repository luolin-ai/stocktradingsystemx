import { NextRequest, NextResponse } from 'next/server';
import { runOrLoadResearchReport } from '../../../../../../backend/ai/graph';

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = new URL(req.url);
		const symbol = searchParams.get('symbol') || '';
		const force = (searchParams.get('force') || '') === '1';
		if (!symbol) return NextResponse.json({ success: false, error: 'symbol is required' }, { status: 400 });
		const r = await runOrLoadResearchReport({ symbol, lang: 'zh-Hant-HK', force });
		return NextResponse.json({ success: true, markdown: r.markdown, cached: !!(r as any).cached, path: (r as any).path });
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 