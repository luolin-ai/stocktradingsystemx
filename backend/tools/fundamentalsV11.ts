import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";

async function fetchJsonWithRetry(url: string, headers: Record<string,string>, timeoutMs: number, retries = 2): Promise<any> {
	let attempt = 0;
	let lastErr: any = null;
	while (attempt <= retries) {
		const controller = new AbortController();
		const t = setTimeout(()=> controller.abort(), timeoutMs);
		try {
			const r = await fetch(url, { headers: headers as any, signal: controller.signal } as any);
			if (!r.ok) throw new Error(`HTTP ${r.status}`);
			return await r.json();
		} catch (e) {
			lastErr = e;
			await new Promise(res=> setTimeout(res, Math.min(1000 * (attempt+1), 3000)));
		} finally { clearTimeout(t); }
		attempt++;
	}
	throw lastErr || new Error("fundamentals_v11 fetch failed");
}

export class FundamentalsV11Tool extends StructuredTool {
	name = "fundamentals_v11" as const;
	description = "調用外部基礎數據接口 /fundamentals/v11（支持美股/港股）。入參：symbols(如 TGT 或 0700.HK)、modules、modulesFields、quoteTypesFilter、formatted、currency、lang、region。返回 JSON。";
	schema = z.object({
		symbols: z.string().min(1),
		modules: z.string().default("price,assetProfile,getCeo,quoteDetail,morningstarFinancials,quoteTrailingReturns"),
		modulesFields: z.string().default(" totalRevenue,psRatio,inventories,ytdChangePercent"),
		quoteTypesFilter: z.string().default("equity"),
		formatted: z.union([z.boolean(), z.string()]).default(true as any),
		currency: z.string().default("USD"),
		lang: z.string().optional(),
		region: z.string().optional(),
		timeoutSec: z.number().min(1).max(60).optional()
	});
	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		try {
			const base = "http://47.237.162.225:8000/fundamentals/v11";
			const qs = new URLSearchParams();
			qs.set("symbols", input.symbols);
			qs.set("modules", input.modules);
			qs.set("modulesFields", input.modulesFields);
			qs.set("quoteTypesFilter", input.quoteTypesFilter);
			qs.set("formatted", String(input.formatted));
			if (input.currency) qs.set("currency", input.currency);
			const isHK = /\.HK$/i.test(input.symbols);
			if (isHK) {
				qs.set("lang", input.lang || "zh-Hant-HK");
				qs.set("region", input.region || "HK");
				if (!input.currency) qs.set("currency", "HKD");
			}
			const url = `${base}?${qs.toString()}`;
			const timeoutMs = Math.max(3000, Math.min(15000, (input.timeoutSec || 8) * 1000));
			const headers = { accept: "application/json" };
			const data = await fetchJsonWithRetry(url, headers, timeoutMs, 2);
			return JSON.stringify(data);
		} catch (e: any) {
			return JSON.stringify({ error: "fundamentals_v11_exception", message: String(e?.message || e) });
		}
	}
} 