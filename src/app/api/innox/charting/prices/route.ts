import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
	try {
		const origin = req.nextUrl.origin;
		const qs = req.nextUrl.searchParams.toString();
		const url = `${origin}/api/innox/hk/prices${qs ? `?${qs}` : ''}`;
		const controller = new AbortController();
		const t = setTimeout(() => controller.abort(), 30000);
		try {
			const r = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
			const j = await r.json();
			return NextResponse.json(j, { status: r.status });
		} finally {
			clearTimeout(t);
		}
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 