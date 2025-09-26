import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";

function toISO(d: Date) { return d.toISOString().slice(0,10); }
function getDateNDaysAgo(days: number): string { const d = new Date(); d.setDate(d.getDate() - days); return toISO(d); }

async function fetchBars(symbol: string, begin?: string, end?: string): Promise<Array<{ ts: number; close: number }>> {
	const b = begin || getDateNDaysAgo(365);
	const e = end || toISO(new Date());
	const url = `/api/innox/stocks/bars?symbol=${encodeURIComponent(symbol)}&begin_time=${encodeURIComponent(b)}&end_time=${encodeURIComponent(e)}&period=day&right=br`;
	const r = await fetch(url as any, { headers: { accept: 'application/json' } as any } as any);
	if (!r.ok) throw new Error(`bars error ${r.status} for ${symbol}`);
	const data = await r.json();
	const candles = Array.isArray(data?.data?.candles) ? data.data.candles : [];
	return candles.map((c: any) => ({ ts: new Date(c.x).getTime(), close: Number(c.y?.[3]) })).filter((p: any)=> isFinite(p.ts) && isFinite(p.close));
}

function computeMetrics(series: Array<{ ts: number; close: number }>) {
	if (!series || series.length < 2) return { n: 0 } as any;
	series = [...series].sort((a,b)=> a.ts - b.ts);
	const start = series[0].close;
	const end = series[series.length-1].close;
	const totalReturn = (end - start) / Math.max(1, start);
	let maxDrawdown = 0; let peak = series[0].close;
	const rets: number[] = [];
	for (let i=1;i<series.length;i++) {
		const c = series[i].close;
		peak = Math.max(peak, c);
		const dd = (c - peak) / peak; if (dd < maxDrawdown) maxDrawdown = dd;
		rets.push((c - series[i-1].close) / series[i-1].close);
	}
	const n = rets.length; if (n === 0) return { n: 0 } as any;
	const mean = rets.reduce((a,b)=>a+b,0) / n;
	const varr = rets.reduce((a,b)=> a + (b-mean)*(b-mean), 0) / n;
	const volatility = Math.sqrt(Math.max(0, varr));
	const sharpe = volatility > 0 ? (mean / volatility) * Math.sqrt(252) : 0; // 简化年化
	return { n: series.length, start, end, totalReturn, maxDrawdown, volatility, sharpe };
}

function corr(a: number[], b: number[]) {
	const n = Math.min(a.length, b.length); if (n === 0) return 0;
	const ma = a.reduce((x,y)=>x+y,0)/n; const mb = b.reduce((x,y)=>x+y,0)/n;
	let num=0, da=0, db=0; for (let i=0;i<n;i++){ const xa=a[i]-ma, xb=b[i]-mb; num+=xa*xb; da+=xa*xa; db+=xb*xb; }
	return (da>0 && db>0) ? (num / Math.sqrt(da*db)) : 0;
}

export class EtfCompareTool extends StructuredTool {
	name = "etf_compare" as const;
	description = "對多只ETF/股票進行區間比較，返回收益、波動、回撤、Sharpe 與相關性矩陣。入參 symbols[], 可選 begin/end(YYYY-MM-DD)。";
	schema = z.object({
		symbols: z.array(z.string()).min(2),
		begin: z.string().optional(),
		end: z.string().optional(),
	});

	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		const syms = input.symbols;
		const begin = input.begin; const end = input.end;
		const seriesMap: Record<string, Array<{ ts:number; close:number }>> = {};
		for (const s of syms) {
			try { seriesMap[s] = await fetchBars(s, begin, end); } catch (e) { seriesMap[s] = []; }
		}
		const metrics: Record<string, any> = {};
		const alignedRets: Record<string, number[]> = {};
		// 计算指标与对齐收益
		for (const s of syms) {
			metrics[s] = computeMetrics(seriesMap[s]);
			const ser = [...(seriesMap[s]||[])].sort((a,b)=>a.ts-b.ts);
			const rets: number[] = [];
			for (let i=1;i<ser.length;i++) rets.push((ser[i].close - ser[i-1].close)/ser[i-1].close);
			alignedRets[s] = rets;
		}
		// 相关性
		const corrMatrix: Record<string, Record<string, number>> = {};
		for (const a of syms) {
			corrMatrix[a] = {} as any;
			for (const b of syms) {
				const c = corr(alignedRets[a]||[], alignedRets[b]||[]);
				corrMatrix[a][b] = Math.round(c*1000)/1000;
			}
		}
		return JSON.stringify({ symbols: syms, begin: begin || getDateNDaysAgo(365), end: end || toISO(new Date()), metrics, correlation: corrMatrix });
	}
} 