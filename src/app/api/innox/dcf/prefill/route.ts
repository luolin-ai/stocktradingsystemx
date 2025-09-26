import { NextRequest, NextResponse } from 'next/server';

function clamp(n: number, min: number, max: number) { return Math.min(max, Math.max(min, n)); }
function toNum(v: any): number | null { const n = Number(v); return Number.isFinite(n) ? n : null; }

function normalizeHkSymbol(sym: string): string {
	const s = String(sym || '').trim();
	if (s.toUpperCase().endsWith(':HK')) return s.replace(/:HK$/i, '.HK');
	return s;
}

export async function GET(req: NextRequest) {
	try {
		const sp = req.nextUrl.searchParams;
		const raw = String(sp.get('symbol') || '').trim();
		const symbol = normalizeHkSymbol(raw);
		if (!symbol) return NextResponse.json({ success: false, error: '缺少 symbol' }, { status: 400 });

		// 構建一組溫和的默認 schedule 調用 DCF 模型以獲取快照
		const years = 5;
		const ebitda = 0.20, da = 0.04, capex = 0.05, nwc = 0.02;
		const toArr = (v:number)=> new Array(years).fill(v).map((x)=> Number(x.toFixed(6)));
		const { fetchDCFModel } = await import('../../../../../../backend/tools/dcfModel');
		let upstream:any = null;
		try {
			upstream = await fetchDCFModel({ symbol, market: (symbol.toUpperCase().endsWith('.HK')?'hk':'us') as any, freq: 'annual' as any, years, ebitdaMarginSchedule: toArr(ebitda), daToRevenueSchedule: toArr(da), capexToRevenueSchedule: toArr(capex), nwcToRevenueSchedule: toArr(nwc), taxMode: 'effective' as any, terminalMethod: 'perpetuity' as any, terminalGrowth: 0.02 });
		} catch {}

		const snapshot = upstream?.snapshot || {};
		const base = {
			revenueTTM: toNum(snapshot?.revenue) ?? null,
			operatingMarginTTM: null,
			grossMarginTTM: null,
			profitMarginTTM: null,
			capexTTM: null,
			depTTM: null,
			ocfTTM: null,
			fcfTTM: null,
			sharesOutstanding: toNum(snapshot?.sharesOutstanding) ?? null,
			beta: toNum(snapshot?.beta) ?? null,
			roic: null,
			roa: null,
			qRevYoY: null,
			currency: String(snapshot?.currency || 'HKD')
		};
		return NextResponse.json({ success: true, data: { symbol, assumptions: { years, revenueGrowth: 0.06, operatingMargin: 0.18, taxRate: 0.18, capexPercent: 0.05, deprPercent: 0.04, nwcPercent: 0.02, wacc: 0.10, terminalGrowth: 0.02 }, baseline: base } });
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 