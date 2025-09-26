import { z } from 'zod';
import { StructuredTool } from '@langchain/core/tools';

const ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export class ChartFinancialsSummaryTool extends StructuredTool {
	name = 'chart_financials_summary' as const;
	description = '獲取圖表頁使用的財務摘要資料。入參：symbol。返回 JSON。';
	schema = z.object({ symbol: z.string().min(3) });
	async _call({ symbol }: z.infer<typeof this.schema>): Promise<string> {
		const url = `${ORIGIN}/api/innox/charting/financials/summary?symbol=${encodeURIComponent(symbol)}`;
		const r = await fetch(url, { headers: { accept: 'application/json' } as any } as any);
		const j = await r.json().catch(() => ({}));
		return JSON.stringify(j);
	}
}

export class IndustryFundamentalsTool extends StructuredTool {
	name = 'industry_fundamentals' as const;
	description = '獲取行業基礎數據（含晨星TTM等）。入參：symbols(逗號分隔)、market(hk/us)。返回 JSON。';
	schema = z.object({ symbols: z.string().min(1), market: (z.string() as any).optional() });
	async _call({ symbols, market }: z.infer<typeof this.schema>): Promise<string> {
		const url = `${ORIGIN}/api/innox/industry/fundamentals?symbols=${encodeURIComponent(symbols)}&market=${encodeURIComponent(market)}`;
		const r = await fetch(url, { headers: { accept: 'application/json' } as any } as any);
		const j = await r.json().catch(() => ({}));
		return JSON.stringify(j);
	}
} 