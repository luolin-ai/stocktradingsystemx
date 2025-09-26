import { NextRequest, NextResponse } from 'next/server';

interface DCFInput {
	symbol: string;
	years?: number; // forecast years
	revenueGrowth?: number[]; // per year, fallback to single growth
	operatingMargin?: number; // EBIT / Revenue (0~1)
	taxRate?: number; // (0~1)
	capexPercent?: number; // CAPEX / Revenue (0~1)
	deprPercent?: number; // Depreciation / Revenue (0~1)
	nwcPercent?: number; // Net working capital as % of Revenue (0~1)
	wacc?: number; // (0~1)
	terminalGrowth?: number; // (0~1)
}

function normalizeHkSymbol(sym: string): string {
	const s = String(sym || '').trim();
	if (s.toUpperCase().endsWith(':HK')) return s.replace(/:HK$/i, '.HK');
	return s;
}

function clamp(n: number, min: number, max: number) { return Math.min(max, Math.max(min, n)); }
function toCsvSchedule(value: number, years: number, min = 0, max = 1) {
	const v = clamp(Number(value||0), min, max);
	return new Array(Math.max(1, years)).fill(v).map((x)=> Number(x.toFixed(6))).join(',');
}

export async function POST(req: NextRequest) {
	try {
		const body: DCFInput = await req.json();
		const rawSymbol = (body.symbol || '').trim();
		const symbol = normalizeHkSymbol(rawSymbol);
		if (!symbol) return NextResponse.json({ success: false, error: '缺少 symbol' }, { status: 400 });

		const years = Math.max(1, Math.min(10, Number(body.years || 5)));
		const operatingMargin = Number(body.operatingMargin ?? 0.18);
		const deprPercent = Number(body.deprPercent ?? 0.04);
		const capexPercent = Number(body.capexPercent ?? 0.05);
		const nwcPercent = Number(body.nwcPercent ?? 0.02);
		const taxRate = Number(body.taxRate ?? 0.25);
		const terminalGrowth = Number(body.terminalGrowth ?? 0.02);

		// 近似：EBITDA Margin ≈ Operating Margin + D&A/Revenue
		const approxEbitdaMargin = clamp(operatingMargin + deprPercent, 0, 0.9);
		const ebitdaScheduleCsv = toCsvSchedule(approxEbitdaMargin, years, 0, 0.9);
		const daScheduleCsv = toCsvSchedule(deprPercent, years, 0, 0.2);
		const capexScheduleCsv = toCsvSchedule(capexPercent, years, 0, 0.3);
		const nwcScheduleCsv = toCsvSchedule(nwcPercent, years, -0.1, 0.2);

		const market = /\.HK$/i.test(symbol) ? 'hk' : 'us';
		const base = 'http://47.237.162.225:8000/valuation/dcf/model';
		const sp = new URLSearchParams();
		sp.set('symbol', symbol);
		sp.set('market', market);
		sp.set('freq', 'annual');
		sp.set('years', String(years));
		sp.set('ebitdaMarginSchedule', ebitdaScheduleCsv);
		sp.set('daToRevenueSchedule', daScheduleCsv);
		sp.set('capexToRevenueSchedule', capexScheduleCsv);
		sp.set('nwcToRevenueSchedule', nwcScheduleCsv);
		sp.set('taxMode', 'effective');
		sp.set('terminalMethod', 'perpetuity');
		sp.set('terminalGrowth', String(terminalGrowth));

		const url = `${base}?${sp.toString()}`;
		const r = await fetch(url, { headers: { accept: 'application/json' } });
		if (!r.ok) return NextResponse.json({ success: false, error: `upstream_error_${r.status}` }, { status: 502 });
		const raw = await r.json().catch(()=>null);
		if (!raw) return NextResponse.json({ success: false, error: 'upstream_empty' }, { status: 502 });

		// 映射為前端現有結構
		const proj = Array.isArray(raw?.projections) ? raw.projections : (Array.isArray(raw?.projectionTable?.Rows) ? [] : []);
		const mappedRows = proj.map((p: any) => {
			const year = Number(p?.t || 0);
			const revenue = Number(p?.revenue || 0);
			const ebit = Number(p?.ebit || 0);
			const dep = Number(p?.da || 0);
			const deltaNwc = Number(p?.deltaNWC || 0);
			const capex = Number(p?.capexAbs || 0);
			const fcff = Number(p?.fcffUsed ?? p?.fcff_formula ?? 0);
			const pv = Number(p?.pv || 0);
			const nopat = ebit * (1 - taxRate);
			return { year, revenue, ebit, nopat, dep, capex, deltaNwc, fcff, pv };
		});
		const terminalPV = Number(raw?.terminalValuePV || 0);
		const terminalValue = Number(raw?.terminalValue || 0);
		const enterpriseValue = Number(raw?.enterpriseValue || raw?.summary?.enterpriseValue || 0);
		const perShare = raw?.perShareIntrinsic ?? raw?.summary?.perShareIntrinsic ?? null;
		const sharesOut = raw?.snapshot?.sharesOutstanding ?? raw?.summary?.sharesOutstanding ?? null;
		const fcffNPV = mappedRows.reduce((s:number, x:any)=> s + (Number(x?.pv||0) || 0), 0);

		return NextResponse.json({
			success: true,
			data: {
				symbol,
				assumptions: {
					years,
					revenueGrowth: Array.isArray(body.revenueGrowth) && body.revenueGrowth.length ? body.revenueGrowth : (raw?.assumptions?.estimatedRevenueCAGR ?? null),
					operatingMargin,
					taxRate,
					capexPercent,
					deprPercent,
					nwcPercent,
					wacc: body.wacc ?? raw?.assumptions?.waccUsed ?? null,
					terminalGrowth
				},
				baseline: { revenueTTM: null, sharesOutstanding: sharesOut },
				projections: mappedRows,
				terminalValue,
				terminalPV,
				fcffNPV,
				enterpriseValue,
				perShare,
				explanation: '來自本機估值服務 /valuation/dcf/model'
			}
		});
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 