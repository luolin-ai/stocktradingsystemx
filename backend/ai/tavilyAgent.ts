import { getTavilyClient } from '../tools/tavily/client';
import { createChatLLM, runLLMPlain } from './LLM';

export interface TavilyResearchInput {
	query: string;
	maxResults?: number;
	timeRange?: string; // 'day'|'week'|'month'|'year' 或 'd'|'w'|'m'|'y'
	includeAnswer?: boolean | 'basic' | 'advanced';
	includeImages?: boolean;
	includeImageDescriptions?: boolean;
	includeRawContent?: boolean | 'markdown' | 'text';
	includeDomains?: string[];
	excludeDomains?: string[];
	country?: string;
	timeoutSec?: number;

	extractTopK?: number; // 对前K个结果做 extract
	extractFormat?: 'markdown' | 'text';
	extractDepth?: 'basic' | 'advanced';
	extractIncludeImages?: boolean;
	extractIncludeFavicon?: boolean;

	crawlUrl?: string;
	crawlInstructions?: string;
	crawlMaxDepth?: number;
	crawlMaxBreadth?: number;
	crawlLimit?: number;
	crawlSelectPaths?: string[];
	crawlSelectDomains?: string[];
	crawlExcludePaths?: string[];
	crawlExcludeDomains?: string[];
	crawlAllowExternal?: boolean;
	crawlIncludeImages?: boolean;
	crawlCategories?: string[];
	crawlExtractDepth?: 'basic' | 'advanced';
	crawlFormat?: 'markdown' | 'text';
	crawlIncludeFavicon?: boolean;
}

export interface TavilyResearchOutput {
	markdown: string;
	sources: Array<{ title: string; url: string; score?: number; favicon?: string }>;
	artifacts: Record<string, any>;
}

function sliceStr(s: string, max = 4000): string {
	const str = String(s || '');
	return str.length > max ? str.slice(0, max) : str;
}

export async function runTavilyResearchAgent(input: TavilyResearchInput): Promise<TavilyResearchOutput> {
	const tvly = getTavilyClient();
	const timeout = typeof input.timeoutSec === 'number' ? input.timeoutSec : 60;

	// 1) Tavily Search
	const searchOptions: any = {
		maxResults: Math.max(1, Math.min(20, Number(input.maxResults || 8))),
		timeRange: input.timeRange,
		includeAnswer: input.includeAnswer,
		includeImages: input.includeImages,
		includeImageDescriptions: input.includeImageDescriptions,
		includeRawContent: input.includeRawContent,
		includeDomains: input.includeDomains,
		excludeDomains: input.excludeDomains,
		country: input.country,
		timeout: timeout,
	};
	const searchRes: any = await tvly.search(input.query, searchOptions);
	const results = Array.isArray(searchRes?.results) ? searchRes.results : [];
	const sources: Array<{ title: string; url: string; score?: number; favicon?: string }> = results.map((r: any) => ({ title: r.title, url: r.url, score: r.score, favicon: r.favicon }));

	// 2) Extract 前K个结果
	const topK = Math.max(0, Math.min(Number(input.extractTopK || 8), results.length));
	let extracted: any = null;
	if (topK > 0) {
		const urls = results.slice(0, topK).map((r: any) => r.url);
		const extractOptions: any = {
			format: input.extractFormat || 'markdown',
			extractDepth: input.extractDepth || 'basic',
			includeImages: Boolean(input.extractIncludeImages),
			includeFavicon: Boolean(input.extractIncludeFavicon),
			timeout: timeout,
		};
		extracted = await tvly.extract(urls, extractOptions);
	}

	// 3) Crawl（可选）
	let crawl: any = null;
	if (input.crawlUrl) {
		const crawlOptions: any = {
			instructions: input.crawlInstructions,
			maxDepth: input.crawlMaxDepth,
			maxBreadth: input.crawlMaxBreadth,
			limit: input.crawlLimit,
			selectPaths: input.crawlSelectPaths,
			selectDomains: input.crawlSelectDomains,
			excludePaths: input.crawlExcludePaths,
			excludeDomains: input.crawlExcludeDomains,
			allowExternal: input.crawlAllowExternal,
			includeImages: input.crawlIncludeImages,
			categories: input.crawlCategories,
			extractDepth: input.crawlExtractDepth,
			format: input.crawlFormat || 'markdown',
			includeFavicon: input.crawlIncludeFavicon,
			timeout: timeout,
		};
		crawl = await tvly.crawl(input.crawlUrl, crawlOptions);
	}

	// 4) 组装上下文并让 LLM 生成详细摘要（Markdown）
	const context = {
		query: input.query,
		search: { options: searchOptions, results: results.slice(0, 20) },
		extract: extracted ? { total: Array.isArray(extracted?.results) ? extracted.results.length : 0 } : null,
		crawl: crawl ? { base_url: crawl.base_url, total: Array.isArray(crawl?.results) ? crawl.results.length : 0 } : null,
	};

	const snippets: string[] = [];
	for (const r of results.slice(0, 12)) {
		if (r?.content) snippets.push(`- ${r.title} — ${sliceStr(r.content, 600)}`);
	}
	if (Array.isArray(extracted?.results)) {
		for (const ex of (extracted.results as any[]).slice(0, 8)) {
			const txt = sliceStr(ex?.raw_content || '', 2000);
			if (txt) snippets.push(`- EXTRACT ${ex.url}\n${txt}`);
		}
	}
	if (Array.isArray(crawl?.results)) {
		for (const cr of (crawl.results as any[]).slice(0, 10)) {
			const txt = sliceStr(cr?.raw_content || '', 1500);
			if (txt) snippets.push(`- CRAWL ${cr.url}\n${txt}`);
		}
	}

	const llm = createChatLLM();
	const sys = [
		'你是資深研究員，擅長整合網路資料並輸出中文詳細報告（Markdown）。',
		'務必：',
		'- 梳理核心結論與量化信息，列出要點；',
		'- 明確矛盾/風險點與不同觀點；',
		'- 保留關鍵數據、時間與機構來源；',
		'- 最後附上「引用來源列表（標題 + URL）」；',
		'- 不要輸出模型思考。',
	].join('\n');
	const user = [
		`用戶查詢：${input.query}`,
		'上下文（節選）：',
		JSON.stringify(context, null, 2),
		'',
		'重點摘錄：',
		snippets.join('\n') || '(無)',
	].join('\n');
	const prompt = `${sys}\n\n${user}`;
	const markdown = await runLLMPlain(prompt);

	return {
		markdown: String(markdown || ''),
		sources: sources.slice(0, 20),
		artifacts: {
			search: searchRes,
			extract: extracted,
			crawl,
		}
	};
} 