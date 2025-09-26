import { z } from 'zod';
import { StructuredTool } from '@langchain/core/tools';
import { getTavilyClient } from './client';

export class TavilyExtractTool extends StructuredTool {
	name = 'tavily_extract' as const;
	description = '使用 Tavily Extract 抽取指定 URL 的內容。入參：urls(字串或字串陣列)、includeImages?、includeFavicon?、extractDepth?(basic|advanced)、format?(markdown|text)、timeoutSec?';
	schema = z.object({
		urls: z.string().min(6).or(z.array(z.string().min(6)).max(20)),
		includeImages: z.boolean().optional(),
		includeFavicon: z.boolean().optional(),
		extractDepth: z.string().optional(),
		format: z.string().optional(),
		timeoutSec: z.number().min(1).max(300).optional()
	});

	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		try {
			const client = getTavilyClient();
			const options: any = {};
			if (typeof input.includeImages === 'boolean') options.includeImages = input.includeImages;
			if (typeof input.includeFavicon === 'boolean') options.includeFavicon = input.includeFavicon;
			if (input.extractDepth) options.extractDepth = input.extractDepth; // 'basic' | 'advanced'
			if (input.format) options.format = input.format; // 'markdown' | 'text'
			if (typeof input.timeoutSec === 'number') options.timeout = input.timeoutSec;

			const urls = input.urls;
			const res = await client.extract(urls as any, options);
			return JSON.stringify({ engine: 'tavily', ...res });
		} catch (e: any) {
			return JSON.stringify({ error: 'tavily_extract_exception', message: String(e?.message || e) });
		}
	}
} 