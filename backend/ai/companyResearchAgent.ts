import { getTavilyClient } from '../tools/tavily/client';
import { runLLMPlain } from './LLM';

export interface CompanyResearchInput {
	symbol: string;
	market?: 'hk' | 'us';
	prompt?: string;
	range?: string; // e.g. 1y, 6m
	interval?: string; // e.g. 1d
	lang?: 'zh-Hant-HK' | 'zh-CN' | 'en';
	searchMaxResults?: number;
	extractTopK?: number;
	crawlUrl?: string;
	timeRange?: string; // Tavily 搜索时间范围 day|week|month|year
	timeoutSec?: number;
}

export interface CompanyResearchResult {
	markdown: string;
	sources: Array<{ title: string; url: string }>;
	artifacts: Record<string, any>;
}

const ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

async function fetchJson(url: string, timeoutMs = 30000): Promise<any> {
	const controller = new AbortController();
	const t = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const r = await fetch(url, { signal: controller.signal } as any);
		if (!r.ok) throw new Error(`HTTP ${r.status}`);
		return await r.json();
	} finally { clearTimeout(t); }
}

function safe<T>(p: Promise<T>, fallback: T): Promise<T> { return p.catch(() => fallback); }

function normUrlKey(u: string): string {
	try { const x = new URL(u); return `${x.hostname.toLowerCase()}${x.pathname.replace(/\/$/,'').toLowerCase()}`; } catch { return String(u || '').toLowerCase(); }
}

function yearFromText(s: string): number | null {
	try { const m = String(s||'').match(/\b(20\d{2})\b/g); if (!m || !m.length) return null; const ys = m.map(v=>Number(v)); return ys.sort((a,b)=>b-a)[0]; } catch { return null; }
}

export async function runCompanyResearchAgent(input: CompanyResearchInput): Promise<CompanyResearchResult> {
	const symbol = String(input.symbol || '').trim();
	const market = (input.market || (/\.HK$/i.test(symbol) ? 'hk' : 'us')) as 'hk' | 'us';
	const interval = input.interval || '1d';
	const range = input.range || '1y';
	const lang = input.lang || 'zh-Hant-HK';
	const timeoutSec = input.timeoutSec || 60;
	const userPrompt = String(input.prompt || '');

	// 1) Web 研究（Tavily：搜索 + 提取 + 可选爬取）
	const tvly = getTavilyClient();
	let searchQueries: string[] = [];
	try {
		const qgen = [
			'你是搜索策略生成器。根據輸入的公司代碼/市場與用戶需求，輸出最重要的搜索查詢詞組列表（繁體中文優先）。',
			'要求：',
			'- 請僅輸出JSON陣列（每項為一條查詢字串），長度6~12條；',
			'- 優先覆蓋：公司概覽/產品與戰略/行業趨勢/競爭格局/財報與指引/風險與監管/IR 與年報/重大事件；',
			'- 若為港股，兼顧港交所公告與中文關鍵詞；避免重複與過長；',
			`輸入：symbol=${symbol} market=${market} lang=${lang} prompt=${userPrompt}`
		].join('\n');
		let out = await runLLMPlain(qgen);
		let arr:any = [];
		try { arr = JSON.parse(String(out||'[]')); } catch {}
		if (Array.isArray(arr)) searchQueries = arr.map((s:any)=> String(s||'').trim()).filter(Boolean).slice(0, 12);
	} catch {}
	if (searchQueries.length < 6) {
		searchQueries = [
			`${symbol} 公司 概覽`,
			`${symbol} 財報 指引`,
			`${symbol} 業務 產品 戰略`,
			`${symbol} 行業 趨勢`,
			`${symbol} 競爭 對手`,
			`${symbol} 風險 監管 公告`,
			`${symbol} 投資者 關係 年報`,
		];
	}
	const searchMaxResults = Math.max(6, Math.min(12, Number(input.searchMaxResults || 12)));
	const allowedTR = ['day','week','month','year','d','w','m','y'] as const;
	const tr = allowedTR.includes((input.timeRange || '') as any) ? input.timeRange : 'year';
	let rawResults: any[] = [];
	let quotaExceeded = false;
	for (const q of searchQueries) {
		if (quotaExceeded) break;
		try {
			const r: any = await tvly.search(q, {
				maxResults: searchMaxResults,
				timeRange: tr as any,
				searchDepth: 'advanced' as any,
				includeRawContent: 'markdown' as any,
				timeout: timeoutSec
			});
			if (Array.isArray(r?.results)) rawResults.push(...r.results);
			console.log('[companyResearch] tavily.search ok', { q, results: Array.isArray(r?.results) ? r.results.length : 0 });
			try { (globalThis as any).__tavilyStats = (globalThis as any).__tavilyStats || { calls: 0, results: 0 }; (globalThis as any).__tavilyStats.calls += 1; (globalThis as any).__tavilyStats.results += (Array.isArray(r?.results)? r.results.length : 0); } catch {}
		} catch (e) {
			const msg = String(e);
			console.log('[companyResearch] tavily.search error', msg);
			if (/usage limit|exceeds.*usage limit/i.test(msg)) { quotaExceeded = true; break; }
		}
	}
	// 证据去重与评分
	const trusted = ['sec.gov','hkexnews.hk','reuters.com','bloomberg.com','ft.com','wsj.com','economist.com','nytimes.com','apnews.com','yahoo.com','investing.com','microsoft.com','google.com'];
	const nowYear = new Date().getFullYear();
	const seenKey = new Set<string>();
	const evidence = [] as Array<{ title: string; url: string; content: string; score: number; host: string; year?: number | null }>;
	for (const r of rawResults) {
		const url = String(r?.url || '');
		const key = normUrlKey(url);
		if (!url || seenKey.has(key)) continue;
		seenKey.add(key);
		let score = Number(r?.score || 0);
		let host = '';
		try { host = new URL(url).hostname.toLowerCase(); } catch { host = ''; }
		if (trusted.some(d => host.endsWith(d))) score += 5;
		const content = String(r?.content || '');
		const yr = yearFromText(content);
		if (yr && yr >= nowYear - 1) score += 2;
		if (content.length > 800) score += 2; if (content.length > 1600) score += 2;
		if (/(\d{2,}|%)/.test(content)) score += 1;
		evidence.push({ title: String(r?.title || url), url, content, score, host, year: yr });
	}
	evidence.sort((a,b)=> b.score - a.score);
	const topEvidence = evidence.slice(0, Math.min(12, evidence.length));
	const extractTopK = Math.max(0, Math.min(Number(input.extractTopK || 10), topEvidence.length));

	let extracted: any = null;
	if (extractTopK > 0 && !quotaExceeded) {
		try {
			const urls = topEvidence.slice(0, extractTopK).map((e) => e.url);
			extracted = await tvly.extract(urls, { format: 'markdown', extractDepth: 'advanced', timeout: timeoutSec });
		} catch (e) { console.log('[companyResearch] tavily.extract error', String(e)); }
	}
	let crawled: any = null;
	if (input.crawlUrl && !quotaExceeded) {
		try {
			crawled = await tvly.crawl(input.crawlUrl, { instructions: 'Find investor relations, earnings, and product pages', maxDepth: 2, limit: 60, extractDepth: 'basic', format: 'markdown', timeout: timeoutSec });
		} catch (e) { console.log('[companyResearch] tavily.crawl error', String(e)); }
	}

	// 2) 本地數據（HK 优先模块 + 价格序列）
	const isHK = market === 'hk';
	const spCommon = new URLSearchParams({ lang, region: isHK ? 'HK' : 'US' });
	const ovQs = new URLSearchParams(spCommon); ovQs.set('symbol', symbol); ovQs.set('modules', 'price,summaryProfile,assetProfile'); ovQs.set('market', 'zh-Hant-HK/HK');
	const anQs = new URLSearchParams(spCommon); anQs.set('symbol', symbol); anQs.set('market', isHK ? 'hk' : 'us'); anQs.set('modules', 'earningsHistory,earningsTrend,industryTrend,sectorTrend');
	const tsQs = new URLSearchParams({ symbol, market: isHK ? 'hk' : 'us', types: 'trailingMarketCap', start: '2023-01-01' });
	const pxQs = new URLSearchParams({ symbol, market, interval, range });

	const [overview, analysis, timeseries, prices] = await Promise.all([
		isHK ? safe(fetchJson(`${ORIGIN}/api/innox/hk/overview?${ovQs.toString()}`), {}) : Promise.resolve({}),
		isHK ? safe(fetchJson(`${ORIGIN}/api/innox/hk/analysis?${anQs.toString()}`), {}) : Promise.resolve({}),
		isHK ? safe(fetchJson(`${ORIGIN}/api/innox/hk/financials/timeseries?${tsQs.toString()}`), {}) : Promise.resolve({}),
		safe(fetchJson(`${ORIGIN}/api/innox/yf/chart?${pxQs.toString()}`), {}),
	]);

	// 生成引用列表（至少5条，权威优先）
	const citations = topEvidence.map((e, i) => `${i + 1}. ${e.title} — ${e.url}`);
	const minCite = Math.min(5, citations.length);

	// 3) 汇总上下文 + 让 LLM 产出结构化Markdown
	const context = {
		symbol, market, interval, range,
		research: { total: topEvidence.length },
		extract: extracted ? { total: Array.isArray(extracted?.results) ? extracted.results.length : 0 } : null,
		crawl: crawled ? { base_url: crawled.base_url, total: Array.isArray(crawled?.results) ? crawled.results.length : 0 } : null,
		data: { overview, analysis, timeseries, prices },
	};

	const prompt = [
		'你是公司的賬目與行業研究分析師，請基於上下文輸出完整的公司研究報告（Markdown）。',
		'必須包含：',
		'- 摘要（3-8條要點，含最新動態）',
		'- 公司概覽（商業模式/產品線/關鍵業務/戰略）',
		'- 行業與競爭（市場規模/增速、主要對手、優勢與短板）',
		'- 財務與經營（收入/毛利/費用/現金流重點，若有數列可用）',
		'- 估值與增長驅動（DCF/倍數、敏感性分析、對標）',
		'- 風險與催化（列出可驗證的指標與時間點）',
		'- ESG/監管/披露（如適用）',
		'- 參考與來源（列出標題+URL；至少5條；正文用 [n] 腳注）',
		'原則：不臆造數字與引用；若資料不足請標注“不足”。',
		'長度目標：≥3000字，條理清晰、分節明確。',
		'',
		`可用引用列表（至少引用前${minCite}條）：\n${citations.join('\n')}`,
		'',
		`上下文: ${JSON.stringify(context).slice(0, 12000)}`,
	].join('\n');

	const markdown = await runLLMPlain(prompt);

	return {
		markdown: String(markdown || ''),
		sources: topEvidence.map(e => ({ title: e.title, url: e.url })),
		artifacts: { tavily: { extracted, crawled, evidence: topEvidence }, data: { overview, analysis, timeseries, prices } }
	};
} 