import { z } from 'zod';
import { StructuredTool } from '@langchain/core/tools';
import { getTavilyClient } from './client';

export class TavilySearchTool extends StructuredTool {
	name = 'tavily_search' as const;
	description = '使用 Tavily Search 檢索網頁資訊（官方 SDK）。入參：query、topic?、searchDepth?、timeRange?、startDate?、endDate?、maxResults?(<=20)、includeAnswer?、includeImages?、includeImageDescriptions?、includeRawContent?(markdown|text|bool)、includeDomains?[], excludeDomains?[], country?、timeoutSec?';
	schema = z.object({
		query: z.string().min(2),
		topic: z.string().optional(),
		searchDepth: z.string().optional(),
		timeRange: z.string().optional(),
		startDate: z.string().optional(),
		endDate: z.string().optional(),
		maxResults: z.number().min(0).max(20).optional(),
		includeAnswer: (z.boolean() as any).or(z.string() as any).optional(),
		includeImages: z.boolean().optional(),
		includeImageDescriptions: z.boolean().optional(),
		includeRawContent: (z.boolean() as any).or(z.string() as any).optional(),
		includeDomains: z.array(z.string()).max(300).optional(),
		excludeDomains: z.array(z.string()).max(150).optional(),
		country: z.string().optional(),
		timeoutSec: z.number().min(1).max(300).optional()
	});

	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		try {
			const client = getTavilyClient();
			const options: any = {};
			if (input.topic) options.topic = input.topic; // 'general' | 'news'
			if (input.searchDepth) options.searchDepth = input.searchDepth; // 'basic' | 'advanced'
			if (input.timeRange) options.timeRange = input.timeRange; // 'day'|'week'|'month'|'year'|'d'|'w'|'m'|'y'
			if (input.startDate) options.startDate = input.startDate; // YYYY-MM-DD
			if (input.endDate) options.endDate = input.endDate; // YYYY-MM-DD
			if (typeof input.maxResults === 'number') options.maxResults = input.maxResults;
			if (typeof input.includeAnswer !== 'undefined') options.includeAnswer = input.includeAnswer;
			if (typeof input.includeImages !== 'undefined') options.includeImages = input.includeImages;
			if (typeof input.includeImageDescriptions !== 'undefined') options.includeImageDescriptions = input.includeImageDescriptions;
			if (typeof input.includeRawContent !== 'undefined') options.includeRawContent = input.includeRawContent;
			if (Array.isArray(input.includeDomains)) options.includeDomains = input.includeDomains;
			if (Array.isArray(input.excludeDomains)) options.excludeDomains = input.excludeDomains;
			if (input.country) options.country = input.country;
			if (typeof input.timeoutSec === 'number') options.timeout = input.timeoutSec;

			const result = await client.search(input.query, options);
			return JSON.stringify({ engine: 'tavily', ...result });
		} catch (e: any) {
			return JSON.stringify({ error: 'tavily_search_exception', message: String(e?.message || e) });
		}
	}
} 