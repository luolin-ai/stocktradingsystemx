import { z } from 'zod';
import { StructuredTool } from '@langchain/core/tools';
import { getTavilyClient } from './client';

export class TavilyMapTool extends StructuredTool {
	name = 'tavily_map' as const;
	description = '使用 Tavily Map 對網站進行圖譜遍歷，返回發現到的URL列表。入參：url、instructions?、maxDepth?、maxBreadth?、limit?、selectPaths?[]、selectDomains?[]、excludePaths?[]、excludeDomains?[]、allowExternal?、categories?[]、timeoutSec?';
	schema = z.object({
		url: z.string().min(6),
		instructions: z.string().optional(),
		maxDepth: z.number().min(1).max(8).optional(),
		maxBreadth: z.number().min(1).max(200).optional(),
		limit: z.number().min(1).max(500).optional(),
		selectPaths: z.array(z.string()).max(50).optional(),
		selectDomains: z.array(z.string()).max(50).optional(),
		excludePaths: z.array(z.string()).max(50).optional(),
		excludeDomains: z.array(z.string()).max(50).optional(),
		allowExternal: z.boolean().optional(),
		categories: z.array(z.string()).max(20).optional(),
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
			if (Array.isArray(input.categories)) options.categories = input.categories;
			if (typeof input.timeoutSec === 'number') options.timeout = input.timeoutSec;
			const res = await (client as any).map(input.url, options);
			return JSON.stringify({ engine: 'tavily', ...res });
		} catch (e: any) {
			return JSON.stringify({ error: 'tavily_map_exception', message: String(e?.message || e) });
		}
	}
} 