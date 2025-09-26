import { z } from 'zod';
import { StructuredTool } from '@langchain/core/tools';

const ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export class SearchAgentTool extends StructuredTool {
	name = 'search_web' as const;
	description = '在本地Google代理進行搜索，返回標題/網址/摘要。入參：q、site?、dateRestrict?(d7/m1/y1)、num?(<=10)';
	schema = z.object({ q: z.string().min(2), site: z.string().optional(), dateRestrict: z.string().optional(), num: z.number().min(1).max(10).default(5) });
	async _call({ q, site, dateRestrict, num }: z.infer<typeof this.schema>): Promise<string> {
		const query = site ? `${q} site:${site}` : q;
		const params = new URLSearchParams({ q: query, num: String(num) });
		if (dateRestrict) params.set('dateRestrict', dateRestrict);
		const url = `${ORIGIN}/api/innox/search/google?${params.toString()}`;
		const r = await fetch(url, { headers: { accept: 'application/json' } as any } as any);
		const j = await r.json().catch(() => ({}));
		return JSON.stringify(j);
	}
} 