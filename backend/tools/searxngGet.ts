import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";

const DEFAULT_BASE = process.env.SEARXNG_BASE || process.env.SEARXNG_API_BASE || "http://103.84.91.187:8080";

export class SearxngGetTool extends StructuredTool {
	name = "searxng_get" as const;
	description = "使用 SearXNG (GET) 檢索，避免某些實例禁止 POST。入參：query、engines?、categories?、language?、maxResults(<=20)。返回 { engine:'searxng', query, results[] }";
	schema = z.object({
		query: z.string().min(1),
		engines: z.string().optional(),
		categories: z.string().optional(),
		language: z.string().optional(),
		maxResults: z.number().min(1).max(20).optional()
	});

	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		const base = (DEFAULT_BASE || '').replace(/\/$/, '');
		const qs = new URLSearchParams();
		qs.set('q', input.query);
		qs.set('format', 'json');
		qs.set('language', input.language || 'zh-CN');
		qs.set('categories', input.categories || 'general,news');
		if (input.engines) qs.set('engines', input.engines);
		const url = `${base}/search?${qs.toString()}`;
		try {
			const controller = new AbortController();
			const timeout = setTimeout(()=>controller.abort(), 25_000);
			const headersBase = { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; InnoxBot/1.0; +https://innox.local)', 'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8' } as any;
			let r = await fetch(url as any, { headers: headersBase, signal: controller.signal as any } as any);
			if (r.status === 403) {
				// 某些實例對 UA 敏感，嘗試最小頭部再試一次
				r = await fetch(url as any, { headers: { accept: 'application/json' } as any, signal: controller.signal as any } as any);
			}
			clearTimeout(timeout);
			if (!r.ok) {
				const text = await r.text();
				return JSON.stringify({ engine: 'searxng', query: input.query, error: `http_${r.status}`, details: text?.slice(0, 400) });
			}
			const data = await r.json();
			const raw: any[] = Array.isArray(data?.results) ? data.results : [];
			const maxN = Math.min(input.maxResults ?? 10, 20);
			const results = raw.slice(0, maxN).map((it: any) => ({ title: it?.title || '', link: it?.url || '', snippet: it?.content || '' })).filter((x:any)=>x.title&&x.link);
			return JSON.stringify({ engine: 'searxng', query: input.query, results });
		} catch (e: any) {
			return JSON.stringify({ engine: 'searxng', query: input.query, error: String(e?.message || e) });
		}
	}
} 