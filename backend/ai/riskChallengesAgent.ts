import { getTavilyClient } from '../tools/tavily/client';
import { runLLMPlain } from './LLM';

export interface RiskChallengesInput {
	symbol: string;
	market?: 'hk' | 'us';
	lang?: 'zh-Hant-HK' | 'zh-CN' | 'en';
	searchMaxResults?: number;
	extractTopK?: number;
	timeRange?: 'day'|'week'|'month'|'year'|'d'|'w'|'m'|'y';
	timeoutSec?: number;
	prompt?: string;
	searchPlan?: { queries?: string[] };
}

export interface RiskChallengesOutput {
	markdown: string;
	sources: Array<{ title: string; url: string }>;
	artifacts?: Record<string, any>;
}

export async function runRiskChallengesAgent(input: RiskChallengesInput): Promise<RiskChallengesOutput> {
	const symbol = String(input.symbol || '').trim();
	const market = (input.market || (/\.HK$/i.test(symbol) ? 'hk' : 'us')) as 'hk' | 'us';
	const lang = input.lang || 'zh-Hant-HK';
	const timeoutSec = input.timeoutSec || 60;
	const tvly = getTavilyClient();

	const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));
	let quotaExceeded = false;

	// 1) 動態查詢計劃（失敗回退到預設五類）
	let Q: string[] = Array.isArray(input.searchPlan?.queries) && input.searchPlan!.queries!.length ? (input.searchPlan!.queries as string[]) : [];
	try {
		const prompt = [
			'你是風險研究的搜索規劃器。根據 symbol/market/lang/用戶需求，生成公司風險與挑戰的動態查詢詞（繁中）。',
			'- 僅輸出JSON陣列，6~14條；需覆蓋：訴訟/監管罰款/供應鏈與成本/網安與隱私/地緣政治/客戶集中/管理層變動/行業特有風險（若適用）。',
			`輸入：symbol=${symbol} market=${market} lang=${lang} prompt=${String(input.prompt||'')}`
		].join('\n');
		let out = await runLLMPlain(prompt);
		let arr:any = [];
		try { arr = JSON.parse(String(out||'[]')); } catch {}
		if (Array.isArray(arr)) Q = arr.map((s:any)=> String(s||'').trim()).filter(Boolean).slice(0, 14);
	} catch {}
	if (Q.length < 6) {
		Q = [
			`${symbol} 訴訟 風險`, `${symbol} 監管 罰款 披露`, `${symbol} 供應鏈 中斷 原材料`, `${symbol} 網絡 安全 數據 泄露`,
			`${symbol} ESG 碳 排放 爭議`, `${symbol} 產品 召回 質量 問題`, `${symbol} 融資 流動性 再融資`, `${symbol} 價格戰 競爭 對手`,
			`${symbol} 地緣 政治 關稅 制裁`, `${symbol} 客戶 集中 度 風險`, `${symbol} 管理層 變動 丑聞`,
			`${symbol} 國內 監管 數據 隱私 反壟斷 內容 審核`, `${symbol} 工業 金融 安全 合規`
		];
	}
	let pool: any[] = [];
	for (const q of Q) {
		if (quotaExceeded) break;
		try {
			const r:any = await tvly.search(q, { maxResults: Math.min(6, input.searchMaxResults || 6), timeRange: input.timeRange || 'year', timeout: timeoutSec, searchDepth: 'advanced' as any });
			if (Array.isArray(r?.results)) pool.push(...r.results);
			console.log('[riskChallenges] tavily.search ok', { q, results: Array.isArray(r?.results) ? r.results.length : 0 });
			try { (globalThis as any).__tavilyStats = (globalThis as any).__tavilyStats || { calls: 0, results: 0 }; (globalThis as any).__tavilyStats.calls += 1; (globalThis as any).__tavilyStats.results += (Array.isArray(r?.results)? r.results.length : 0); } catch {}
			// 輕微間隔，避免連續打滿限額
			await sleep(120);
		} catch (e: any) {
			const msg = String(e?.message || e || '');
			console.log('[riskChallenges] tavily.search error', msg);
			if (/usage limit/i.test(msg)) { quotaExceeded = true; break; }
		}
	}
	// 去重 + 取 TopK
	const seen = new Set<string>();
	const items = pool.filter((it)=>{ const u = String(it?.url||''); if (!u||seen.has(u)) return false; seen.add(u); return true; }).slice(0, 60);
	const topK = Math.min(Number(input.extractTopK || 18), items.length);
	let extracted: any = null;
	if (topK > 0) {
		try { extracted = await tvly.extract(items.slice(0, topK).map((r:any)=>r.url), { format: 'markdown', extractDepth: 'advanced', timeout: timeoutSec }); } catch {}
	}
	const sources = items.slice(0, 24).map((r:any)=> ({ title: String(r?.title||''), url: String(r?.url||'') }));

	// 2) 讓 LLM 生成風險登記表 + 要點摘要（覆蓋五類）
	const ctx = { symbol, market, lang, sources: sources.slice(0, 24), extract: Array.isArray(extracted?.results) ? extracted.results.slice(0, 24) : [] };
	const prompt = [
		'你是一名上市公司風險與合規分析師。基於上下文資料，輸出“公司面臨的挑戰與行業風險”章節（Markdown）。',
		'要求：',
		'- 要點摘要（12-20條），每條指明風險方向、受影響業務/指標與關鍵依據（簡述來源標題並標注[n]）。',
		'- 風險對照表（至少5大類逐類覆蓋）：類別 | 主要挑戰 | 近6-12月動態 | 關鍵證據 | 受影響KPI | 監測頻率 | 緩釋措施 | 來源[n]。',
		'- 最少覆蓋：地緣政治風險、成本與盈利壓力、國內監管壓力、遊戲業務挑戰、工業金融與安全風險；不適用則標註“不足/未知”。',
		'- 製作“事件時間線”小節（≤12條，時間 | 事件 | 影響 | 來源[n]）。',
		'- 表述務必可追溯，引用來源（標題+URL）≥12；正文用 [n] 腳注。嚴禁臆造。',
		'',
		`上下文（節選）：${JSON.stringify(ctx).slice(0, 12000)}`
	].join('\n');
	const markdown = await runLLMPlain(prompt);

	return { markdown: String(markdown || ''), sources, artifacts: { extracted, poolSize: pool.length, quotaExceeded } };
} 