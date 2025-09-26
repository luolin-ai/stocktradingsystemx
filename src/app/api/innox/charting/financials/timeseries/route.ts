import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
	try {
		const origin = req.nextUrl.origin;
		const qs = req.nextUrl.searchParams.toString();
		const url = `${origin}/api/innox/hk/financials/timeseries${qs ? `?${qs}` : ''}`;
		const r = await fetch(url, { headers: { accept: 'application/json' } });
		const j = await r.json();
		return NextResponse.json(j, { status: r.status });
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 