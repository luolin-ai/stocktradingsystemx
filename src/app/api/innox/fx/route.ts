import { NextRequest, NextResponse } from 'next/server';

async function fetchWithTimeout(url: string, ms = 8000) {
	const controller = new AbortController();
	const t = setTimeout(() => controller.abort(), ms);
	try {
		const res = await fetch(url, { signal: controller.signal });
		if (!res.ok) throw new Error(`Upstream ${res.status}`);
		return await res.json();
	} finally { clearTimeout(t); }
}

export async function GET(req: NextRequest) {
	try {
		const base = String(req.nextUrl.searchParams.get('base') || 'USD').toUpperCase();
		const target = String(req.nextUrl.searchParams.get('target') || 'HKD').toUpperCase();
		if (base === target) return NextResponse.json({ success: true, data: { rate: 1, asOf: new Date().toISOString(), base, target } });
		const url = `https://api.exchangerate.host/latest?base=${encodeURIComponent(base)}&symbols=${encodeURIComponent(target)}`;
		const j = await fetchWithTimeout(url, 8000);
		const rate = Number(j?.rates?.[target] || 0) || 0;
		return NextResponse.json({ success: true, data: { rate, asOf: j?.date || new Date().toISOString(), base, target } });
	} catch (e: any) {
		return NextResponse.json({ success: true, data: { rate: 1, asOf: new Date().toISOString() }, warning: String(e?.message || e) });
	}
} 