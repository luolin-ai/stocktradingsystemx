import { getTavilyClient } from '../tools/tavily/client';
import { runLLMPlain } from './LLM';

export interface AnalystInsightsInput {
	symbol: string;
	market?: 'hk' | 'us';
	queryAddons?: string[];
	timeRange?: 'day'|'week'|'month'|'year'|'d'|'w'|'m'|'y';
	maxResults?: number;
	extractTopK?: number;
	timeoutSec?: number;
	prompt?: string;
	searchPlan?: { queries?: string[] };
}

export interface AnalystInsightsOutput {
	markdown: string;
	sources: Array<{ title: string; url: string }>;
	artifacts?: Record<string, any>;
}

const ANALYST_KEYWORDS = ['analyst', 'research report', 'initiation', 'upgrade', 'downgrade', 'target price', 'buy rating', 'neutral', 'sell rating', 'earnings preview', 'post-earnings'];
const CN_ANALYST = ['分析師', '研究報告', '首次覆蓋', '上調評級', '下調評級', '目標價', '買入評級', '中性', '賣出評級', '業績前瞻', '業績點評'];
const TRUSTED_HOST_SUFFIX = ['bloomberg.com','reuters.com','ft.com','wsj.com','morningstar.com','seer','seekingalpha.com','investopedia.com','sec.gov','hkexnews.hk','nytimes.com'];

export async function runAnalystInsightsAgent(input: AnalystInsightsInput): Promise<AnalystInsightsOutput> {
	const symbol = String(input.symbol || '').trim();
	const tvly = getTavilyClient();
	const timeout = input.timeoutSec || 60;
	const maxResults = Math.min(20, Math.max(6, input.maxResults || 12));
	const timeRange = input.timeRange || 'year';

	let queries: string[] = Array.isArray(input.searchPlan?.queries) && input.searchPlan!.queries!.length ? (input.searchPlan!.queries as string[]) : [];
	try {
		const qgen = [
			'你是“分析師觀點”搜索規劃器。請根據 symbol 與用戶需求，輸出6~12條中文/英文混合的查詢字串，用於獲取權威機構的研究、評級與目標價信息。',
			'- 僅輸出JSON陣列；避免冗長與重複；適度加入 earnings preview/review/target price/rating change 關鍵詞；',
			`輸入：symbol=${symbol} prompt=${String(input.prompt||'')}`
		].join('\n');
		let out = await runLLMPlain(qgen);
		let arr:any = [];
		try { arr = JSON.parse(String(out||'[]')); } catch {}
		if (Array.isArray(arr)) queries = arr.map((s:any)=> String(s||'').trim()).filter(Boolean).slice(0, 12);
	} catch {}
	if (queries.length < 6) {
		queries = [
			`${symbol} ${CN_ANALYST.join(' | ')}`,
			`${symbol} ${ANALYST_KEYWORDS.join(' | ')}`,
			...(input.queryAddons || [])
		];
	}
	let pool:any[] = [];
	for (const q of queries) {
		try {
			const r:any = await tvly.search(q, { maxResults, timeRange, searchDepth: 'advanced' as any, includeRawContent: 'markdown' as any, timeout });
			if (Array.isArray(r?.results)) pool.push(...r.results);
			// debug log（非 SSE）：返回結果統計
			console.log('[analystInsights] tavily.search ok', { q, results: Array.isArray(r?.results) ? r.results.length : 0 });
			try { (globalThis as any).__tavilyStats = (globalThis as any).__tavilyStats || { calls: 0, results: 0 }; (globalThis as any).__tavilyStats.calls += 1; (globalThis as any).__tavilyStats.results += (Array.isArray(r?.results)? r.results.length : 0); } catch {}
		} catch (e) {
			console.log('[analystInsights] tavily.search error', String(e));
		}
	}
	// 篩選權威來源 + 去重
	const seen = new Set<string>();
	const scored = pool
		.filter((r:any)=>{ const u = String(r?.url||''); if (!u || seen.has(u)) return false; seen.add(u); return true; })
		.map((r:any)=>{
			let s = Number(r?.score || 0);
			try { const host = new URL(r.url).hostname.toLowerCase(); if (TRUSTED_HOST_SUFFIX.some(d=> host.endsWith(d))) s += 4; } catch {}
			const len = String(r?.content||'').length; if (len>600) s+=1; if (len>1500) s+=1;
			return { ...r, __s: s };
		})
		.sort((a,b)=> b.__s - a.__s)
		.slice(0, 20);

	const topK = Math.min(Number(input.extractTopK || 10), scored.length);
	let extracted:any = null;
	if (topK > 0) {
		try { extracted = await tvly.extract(scored.slice(0, topK).map((x:any)=>x.url), { format: 'markdown', extractDepth: 'advanced', timeout }); } catch {}
	}
	const sources = scored.slice(0, 20).map((r:any)=> ({ title: String(r?.title||''), url: String(r?.url||'') }));

	const ctx = { symbol, timeRange, sources, extract: Array.isArray(extracted?.results) ? extracted.results.slice(0, 20) : [] };
	const prompt = [
		'你是“分析師觀點提煉Agent”。任務：基於權威機構/媒體的研究與點評，總結分析師對該公司的核心觀點與推理鏈，並標注依據。',
		'請輸出 Markdown：',
		'- 要點摘要（6-12條）',
		'- 分析師觀點對照表：來源 | 結論/評級 | 目標價/假設 | 核心論據 | 發布時間 | 來源[n]',
		'- 共識與分歧（指出不同機構觀點差異及原因）',
		'- 變更與催化（近期升降評/目標價變化、觸發條件）',
		'- 參考與來源（標題+URL，至少5條；正文用 [n] 腳注）',
		'嚴禁臆造；如資料不足，標註“不足”。',
		'',
		`上下文：${JSON.stringify(ctx).slice(0, 12000)}`
	].join('\n');
	const markdown = await runLLMPlain(prompt);
	return { markdown: String(markdown || ''), sources, artifacts: { extracted, poolSize: pool.length } };
} 