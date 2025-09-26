import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";

const ORIGIN = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export class HKOverviewTool extends StructuredTool {
	name = "hk_overview" as const;
	description = "獲取公司概況與基本資料。輸入 symbol(.HK)、lang、region、modules(如 price,summaryProfile,assetProfile)";
	schema = z.object({
		symbol: z.string().min(3),
		lang: z.string().default("zh-Hant-HK"),
		region: z.string().default("HK"),
		modules: z.string().default("price,summaryProfile,assetProfile"),
		market: z.string().default("zh-Hant-HK/HK")
	});
	async _call({ symbol, lang, region, modules, market }: z.infer<typeof this.schema>): Promise<string> {
		const qs = new URLSearchParams({ symbol, lang, region, modules, market });
		const url = `${ORIGIN}/api/innox/hk/overview?${qs.toString()}`;
		const r = await fetch(url, { headers: { accept: "application/json" } as any } as any);
		if (!r.ok) throw new Error(`hk_overview error ${r.status}`);
		const data = await r.json();
		return JSON.stringify(data);
	}
}

export class HKAnalysisTool extends StructuredTool {
	name = "hk_analysis" as const;
	description = "獲取盈餘、評級、行業趨勢等分析。輸入 symbol(.HK)、lang、region、modules";
	schema = z.object({
		symbol: z.string().min(3),
		lang: z.string().default("zh-Hant-HK"),
		region: z.string().default("HK"),
		modules: z.string().default("upgradeDowngradeHistory,earningsHistory,earningsTrend,industryTrend,indexTrend,sectorTrend"),
		market: z.string().default("hk")
	});
	async _call({ symbol, lang, region, modules, market }: z.infer<typeof this.schema>): Promise<string> {
		const qs = new URLSearchParams({ symbol, lang, region, modules, market });
		const url = `${ORIGIN}/api/innox/hk/analysis?${qs.toString()}`;
		const r = await fetch(url, { headers: { accept: "application/json" } as any } as any);
		if (!r.ok) throw new Error(`hk_analysis error ${r.status}`);
		const data = await r.json();
		return JSON.stringify(data);
	}
}

export class HKOwnershipTool extends StructuredTool {
	name = "hk_ownership" as const;
	description = "獲取機構、內幕持倉等信息。輸入 symbol(.HK)、modules、market";
	schema = z.object({
		symbol: z.string().min(3),
		modules: z.string().default("institutionOwnership,fundOwnership,majorDirectHolders,majorHoldersBreakdown,insiderTransactions,insiderHolders,netSharePurchaseActivity"),
		market: z.string().default("hk")
	});
	async _call({ symbol, modules, market }: z.infer<typeof this.schema>): Promise<string> {
		const qs = new URLSearchParams({ symbol, modules, market });
		const url = `${ORIGIN}/api/innox/hk/ownership?${qs.toString()}`;
		const r = await fetch(url, { headers: { accept: "application/json" } as any } as any);
		if (!r.ok) throw new Error(`hk_ownership error ${r.status}`);
		const data = await r.json();
		return JSON.stringify(data);
	}
}

export class HKTimeseriesTool extends StructuredTool {
	name = "hk_timeseries" as const;
	description = "獲取財務時序，如trailing/quarterly市值等。輸入 symbol(.HK)、types、market、start(YYYY-MM-DD)";
	schema = z.object({
		symbol: z.string().min(3),
		types: z.string().default("quarterlyMarketCap,trailingMarketCap"),
		market: z.string().default("hk"),
		start: z.string().default("2023-01-01")
	});
	async _call({ symbol, types, market, start }: z.infer<typeof this.schema>): Promise<string> {
		const qs = new URLSearchParams({ symbol, types, market, start });
		const url = `${ORIGIN}/api/innox/hk/financials/timeseries?${qs.toString()}`;
		const r = await fetch(url, { headers: { accept: "application/json" } as any } as any);
		if (!r.ok) throw new Error(`hk_timeseries error ${r.status}`);
		const data = await r.json();
		return JSON.stringify(data);
	}
}

export class HKPricesTool extends StructuredTool {
	name = "hk_prices" as const;
	description = "獲取價格序列。輸入 symbol(.HK)、interval(如1d)、range(如1y) 或 start/end";
	schema = z.object({
		symbol: z.string().min(3),
		interval: z.string().default("1d"),
		range: z.string().default("1y"),
		market: z.string().default("hk"),
		start: z.string().optional(),
		end: z.string().optional()
	});
	async _call({ symbol, interval, range, market, start, end }: z.infer<typeof this.schema>): Promise<string> {
		const qs = new URLSearchParams({ symbol, interval, market });
		if (start) qs.set("start", start);
		if (end) qs.set("end", end);
		if (!start && !end) qs.set("range", range);
		const url = `${ORIGIN}/api/innox/hk/prices?${qs.toString()}`;
		const r = await fetch(url, { headers: { accept: "application/json" } as any } as any);
		if (!r.ok) throw new Error(`hk_prices error ${r.status}`);
		const data = await r.json();
		return JSON.stringify(data);
	}
} 