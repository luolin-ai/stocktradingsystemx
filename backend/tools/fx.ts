import { z } from 'zod';
import { StructuredTool } from '@langchain/core/tools';

const ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

async function fetchJson(url: string) {
	const r = await fetch(url, { headers: { accept: 'application/json' } as any } as any);
	if (!r.ok) throw new Error(`HTTP ${r.status}`);
	return r.json();
}

async function googleFallback(base: string, target: string): Promise<number | null> {
	try {
		const url = `${ORIGIN}/api/innox/search/google?q=${encodeURIComponent(`${base} to ${target} rate`)}&num=3&dateRestrict=d7`;
		const j = await fetchJson(url);
		const items = j?.data?.items || [];
		for (const it of items) {
			const txt = `${it.title||''} ${it.snippet||''}`;
			const m = txt.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:${base}\s*=?\s*${target}|rate)/i);
			if (m) {
				const v = Number(m[1]);
				if (Number.isFinite(v) && v > 0) return v;
			}
		}
		return null;
	} catch { return null; }
}

export class FxRatesTool extends StructuredTool {
	name = 'fx_rates' as const;
	description = '獲取匯率（base→target）。入參：base、target；返回 { rate, asOf }。當本地API無效時將嘗試搜索抽取。';
	schema = z.object({ base: z.string().min(3), target: z.string().min(3) });
	async _call({ base, target }: z.infer<typeof this.schema>): Promise<string> {
		try {
			const url = `${ORIGIN}/api/innox/fx?base=${encodeURIComponent(base)}&target=${encodeURIComponent(target)}`;
			const j = await fetchJson(url);
			const rate = Number(j?.data?.rate || 0) || 0;
			if (rate > 0) return JSON.stringify({ rate, asOf: j?.data?.asOf, base, target, source: 'local' });
			const g = await googleFallback(base, target);
			if (g && g > 0) return JSON.stringify({ rate: g, asOf: new Date().toISOString(), base, target, source: 'google' });
			return JSON.stringify({ error: 'rate_not_found', base, target });
		} catch (e: any) {
			const g = await googleFallback(base, target);
			if (g && g > 0) return JSON.stringify({ rate: g, asOf: new Date().toISOString(), base, target, source: 'google' });
			return JSON.stringify({ error: 'fx_tool_failed', message: String(e?.message || e) });
		}
	}
} 