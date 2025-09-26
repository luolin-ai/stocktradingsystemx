import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";

const BASE = "https://meiguapi.haiweiai.cn";

export class SearchUSStocksTool extends StructuredTool {
  name = "search_us_stocks" as const;
  description = "根据关键字搜索美股/ETF列表，用于找代码、名称等。输入 keyword。";
  schema = z.object({ keyword: z.string().min(1) });

  async _call({ keyword }: z.infer<typeof this.schema>): Promise<string> {
    const url = `${BASE}/USstocksearch?keyword=${encodeURIComponent(keyword)}`;
    const r = await fetch(url, { headers: { accept: "application/json" } });
    if (!r.ok) throw new Error(`Search API error: ${r.status}`);
    const data = await r.json();

    // 尽量找到列表数组
    let list: any[] = [];
    if (Array.isArray(data)) list = data;
    else {
      for (const k of Object.keys(data || {})) {
        const v = (data as any)[k];
        if (Array.isArray(v)) { list = v; break; }
      }
    }
    const simplified = list.slice(0, 10).map((it) => ({
      symbol: it.symbol || it.ticker || it.code || it.s || it.Symbol,
      name: it.name || it.companyName || it.n || it.Name,
      exchange: it.exchange || it.exchangeCode || it.ex || it.Exchange,
      type: it.type || it.assetType || undefined,
    }));
    return JSON.stringify({ total: list.length, items: simplified });
  }
}

export class GetBarsByDateTool extends StructuredTool {
  name = "get_bars_by_date" as const;
  description = "获取K线与常用指标；period: day/60m/30m 等；right: br(不复权)/前复权等。输入 symbol, begin_time(YYYY-MM-DD), end_time(YYYY-MM-DD), period, right。";
  schema = z.object({
    symbol: z.string().min(1),
    begin_time: z.string().min(8).describe("YYYY-MM-DD"),
    end_time: z.string().min(8).describe("YYYY-MM-DD"),
    period: z.string().default("day"),
    right: z.string().default("br"),
  });

  async _call({ symbol, begin_time, end_time, period, right }: z.infer<typeof this.schema>): Promise<string> {
    const params = new URLSearchParams({ symbol, begin_time, end_time, period, right });
    const url = `${BASE}/get_bars_by_date/?${params.toString()}`;
    const r = await fetch(url, { headers: { accept: "application/json" } });
    if (!r.ok) throw new Error(`Bars API error: ${r.status}`);
    const data = await r.json();

    const bars: any[] = Array.isArray(data?.bars) ? data.bars : [];
    // 仅保留末尾最多300条，并精简字段
    const trimmed = bars.slice(-300).map((b) => ({
      t: b.timestamp || b.time,
      o: b.open,
      h: b.high,
      l: b.low,
      c: b.close,
      v: b.volume,
    }));

    const meta = {
      symbol: data?.symbol || symbol,
      period,
      right,
      count: trimmed.length,
      range: { begin: begin_time, end: end_time },
    };
    return JSON.stringify({ meta, bars: trimmed });
  }
} 