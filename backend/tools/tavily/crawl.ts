import { z } from 'zod';
import { StructuredTool } from '@langchain/core/tools';
import { getTavilyClient } from './client';

export class TavilyCrawlTool extends StructuredTool {
	name = 'tavily_crawl' as const;
	description = '使用 Tavily Crawl 以圖遍歷方式抓取多頁內容。入參：url、instructions?、maxDepth?、maxBreadth?、limit?、selectPaths?[]、selectDomains?[]、excludePaths?[]、excludeDomains?[]、allowExternal?、includeImages?、categories?[]、extractDepth?(basic|advanced)、format?(markdown|text)、includeFavicon?、timeoutSec?';
	schema = z.object({
		url: z.string().min(6),
		instructions: z.string().optional(),
		maxDepth: z.number().min(1).optional(),
		maxBreadth: z.number().min(1).optional(),
		limit: z.number().min(1).optional(),
		selectPaths: z.array(z.string()).optional(),
		selectDomains: z.array(z.string()).optional(),
		excludePaths: z.array(z.string()).optional(),
		excludeDomains: z.array(z.string()).optional(),
		allowExternal: z.boolean().optional(),
		includeImages: z.boolean().optional(),
		categories: z.array(z.string()).optional(),
		extractDepth: z.string().optional(),
		format: z.string().optional(),
		includeFavicon: z.boolean().optional(),
		timeoutSec: z.number().min(1).max(300).optional()
	});

	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		try {
			const client = getTavilyClient();
			const options: any = {};
			if (input.instructions) options.instructions = input.instructions;
			if (typeof input.maxDepth === 'number') options.maxDepth = input.maxDepth;
			if (typeof input.maxBreadth === 'number') options.maxBreadth = input.maxBreadth;
			if (typeof input.limit === 'number') options.limit = input.limit;
			if (Array.isArray(input.selectPaths)) options.selectPaths = input.selectPaths;
			if (Array.isArray(input.selectDomains)) options.selectDomains = input.selectDomains;
			if (Array.isArray(input.excludePaths)) options.excludePaths = input.excludePaths;
			if (Array.isArray(input.excludeDomains)) options.excludeDomains = input.excludeDomains;
			if (typeof input.allowExternal === 'boolean') options.allowExternal = input.allowExternal;
			if (typeof input.includeImages === 'boolean') options.includeImages = input.includeImages;
			if (Array.isArray(input.categories)) options.categories = input.categories;
			if (input.extractDepth) options.extractDepth = input.extractDepth;
			if (input.format) options.format = input.format;
			if (typeof input.includeFavicon === 'boolean') options.includeFavicon = input.includeFavicon;
			if (typeof input.timeoutSec === 'number') options.timeout = input.timeoutSec;

			const res = await client.crawl(input.url, options);
			return JSON.stringify({ engine: 'tavily', ...res });
		} catch (e: any) {
			return JSON.stringify({ error: 'tavily_crawl_exception', message: String(e?.message || e) });
		}
	}
} 