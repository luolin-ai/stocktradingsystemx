import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";

async function fetchJsonWithRetry(url: string, timeoutMs: number, retries = 2): Promise<any> {
	let last:any=null;
	for (let i=0;i<=retries;i++) {
		const controller = new AbortController();
		const t = setTimeout(()=> controller.abort(), timeoutMs);
		try {
			const r = await fetch(url, { headers: { accept: 'application/json' } as any, signal: controller.signal } as any);
			if (!r.ok) throw new Error(`HTTP ${r.status}`);
			return await r.json();
		} catch(e){ last=e; await new Promise(res=> setTimeout(res, 500*(i+1))); }
		finally { clearTimeout(t); }
	}
	throw last || new Error('timeseries fetch failed');
}

export class FundamentalsTimeseriesTool extends StructuredTool {
	name = "fundamentals_timeseries" as const;
	description = "拉取現金流等時序數據（fundamentals/timeseries/v1/cashflow_full）。入參：symbol(可多個逗號分隔)、lang、region、market、merge(默認false)、padTimeSeries(默認true)、timeoutSec?";
	schema = z.object({
		symbol: z.string().min(3),
		lang: z.string().default('zh-Hant-HK'),
		region: z.string().default('HK'),
		market: z.string().default('hk'),
		merge: z.union([z.boolean(), z.string()]).default(false as any),
		padTimeSeries: z.union([z.boolean(), z.string()]).default(true as any),
		timeoutSec: z.number().min(1).max(60).optional()
	});
	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		try {
			const base = 'http://47.237.162.225:8000/fundamentals/timeseries/v1/cashflow_full';
			const qs = new URLSearchParams();
			qs.set('symbol', input.symbol);
			qs.set('lang', input.lang);
			qs.set('region', input.region);
			qs.set('market', input.market);
			qs.set('merge', String(input.merge));
			qs.set('padTimeSeries', String(input.padTimeSeries));
			const url = `${base}?${qs.toString()}`;
			const data = await fetchJsonWithRetry(url, Math.max(3000, Math.min(15000, (input.timeoutSec||10)*1000)), 2);
			return JSON.stringify(data);
		} catch (e:any) {
			return JSON.stringify({ error: 'fundamentals_timeseries_exception', message: String(e?.message || e) });
		}
	}
} 