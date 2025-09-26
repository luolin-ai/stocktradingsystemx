import { createChatLLM, runAgentWithOpenAPITools, runLLMPlain } from './LLM';
import { getTavilyClient } from '../tools/tavily/client';
import { CallbackManager } from '@langchain/core/callbacks/manager';
import { createOpenAIToolsAgent, AgentExecutor } from 'langchain/agents';
import { getRegisteredTools } from './toolRegistry';
import { ChatPromptTemplate } from '@langchain/core/prompts';

export interface MultiAgentInput {
	symbol: string;
	market?: string;
	prompt: string;
	range?: string; // e.g. 1y, 6m
	interval?: string; // e.g. 1d
	lang?: string; // zh-Hant-HK | zh-CN | en
}

export interface MultiAgentResult {
	markdown: string;
	artifacts: Record<string, any>;
}

const ORIGIN = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

async function fetchJson(url: string, timeoutMs = 30000, retries = 3): Promise<any> {
	const reqId = Math.random().toString(36).slice(2, 5);
	console.log(`[fetchJson:${reqId}] ${url}`);
	
	for (let i = 0; i < retries; i++) {
		if (i > 0) console.log(`[fetchJson:${reqId}] Retry ${i}/${retries}`);
		
		const controller = new AbortController();
		const t = setTimeout(() => controller.abort(), timeoutMs);
		try {
			const res = await fetch(url, { 
				signal: controller.signal, 
				headers: { 
					'accept': 'application/json',
					'user-agent': 'Mozilla/5.0 INNOX/1.0'
				} as any 
			} as any);
			
			if (!res.ok) {
				const errText = await res.text().catch(() => '');
				console.error(`[fetchJson:${reqId}] Error ${res.status}: ${errText.slice(0, 100)}`);
				
				if (i < retries - 1) {
					// 指数退避
					await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i)));
					continue;
				}
				throw new Error(`HTTP ${res.status} Error: ${errText.slice(0, 200)}`);
			}
			
			const data = await res.json();
			console.log(`[fetchJson:${reqId}] Success: ${typeof data === 'object' ? 'object' : 'non-object'}`);
			return data;
		} finally {
			clearTimeout(t);
		}
	}
	
	throw new Error(`Failed after ${retries} retries`);
}

function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
	return fn().catch(() => fallback);
}

function escapeCurlyBraces(input: string): string {
	return String(input || '').replace(/\{/g, '{{').replace(/\}/g, '}}');
}

function calcQuantFromTimeseries(timeseries: any): Record<string, any> {
	try {
		const rows = (timeseries?.data || []).filter((d: any) => d.metric === 'trailingMarketCap');
		const pts = rows.map((r: any) => ({ t: new Date(r.date).getTime(), v: Number(r.value) }))
			.filter((p: any) => isFinite(p.t) && isFinite(p.v))
			.sort((a: any, b: any) => a.t - b.t);
		if (pts.length < 2) return {};
		const start = pts[0].v;
		const end = pts[pts.length - 1].v;
		const ret = (end - start) / start;
		let sum = 0, sum2 = 0;
		for (let i = 1; i < pts.length; i++) {
			const r = (pts[i].v - pts[i - 1].v) / Math.max(1, pts[i - 1].v);
			sum += r; sum2 += r * r;
		}
		const n = Math.max(1, pts.length - 1);
		const mean = sum / n;
		const vol = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
		return { trailingCapStart: start, trailingCapEnd: end, trailingCapReturn: ret, steps: n, stepVol: vol };
	} catch { return {}; }
}

function calcQuantFromPrices(prices: any): Record<string, any> {
	try {
		const list = Array.isArray(prices?.data) ? prices.data : [];
		const pts = list
			.map((r: any) => ({ t: new Date(r.date).getTime(), c: Number(r.close) }))
			.filter((p: any) => isFinite(p.t) && isFinite(p.c))
			.sort((a: any, b: any) => a.t - b.t);
		if (pts.length < 2) return {};
		const start = pts[0].c;
		const end = pts[pts.length - 1].c;
		const periodReturn = (end - start) / start;
		let sum = 0, sum2 = 0;
		for (let i = 1; i < pts.length; i++) {
			const r = (pts[i].c - pts[i - 1].c) / Math.max(1, pts[i - 1].c);
			sum += r; sum2 += r * r;
		}
		const n = Math.max(1, pts.length - 1);
		const mean = sum / n;
		const dailyVol = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
		return { priceStart: start, priceEnd: end, periodReturn, points: pts.length, dailyVol };
	} catch { return {}; }
}

async function researchWithTools(queries: string[], callbacks?: ReturnType<typeof CallbackManager.fromHandlers> | any[]) {
  try {
    const llm = createChatLLM({ callbacks });
    const tools = getRegisteredTools();
    const sys = escapeCurlyBraces([
      '你是研究助理。仅使用提供的HTTP工具完成检索。',
      '对于给定查询，调用 Google 本地代理工具 /api/innox/search/google 获取结果，汇总成JSON：{"items":[{"title","link","snippet"}]}。',
      '不要臆造URL。若工具返回错误，简要说明错误并继续下一条查询。'
    ].join('\n'));
    const prompt = ChatPromptTemplate.fromMessages([
      ['system', sys],
      ['human', '{input}'],
      ['placeholder', '{agent_scratchpad}'],
    ]);
    const agent = await createOpenAIToolsAgent({ llm, tools, prompt });
    const executor = new AgentExecutor({ agent, tools, maxIterations: 3 });
    const out: Array<{ title: string; link: string; snippet?: string }> = [];
    for (const q of queries) {
      try {
        const res: any = await executor.invoke({ input: `查询: ${q}\n请以JSON输出。` });
        const text = String(res?.output || '');
        const json = JSON.parse(text);
        const items = Array.isArray(json?.items) ? json.items : [];
        for (const it of items) out.push({ title: it.title, link: it.link, snippet: it.snippet });
      } catch {}
    }
    return out;
  } catch (e) {
    console.warn('[researchWithTools] failed, fallback to SDK:', (e as any)?.message || e);
    return [] as any[];
  }
}

// 多代理报告生成器
export async function runMultiAgentReport(input: MultiAgentInput, callbacks?: ReturnType<typeof CallbackManager.fromHandlers> | any[]): Promise<MultiAgentResult> {
	const llm = createChatLLM({ callbacks });
	const symbol = input.symbol?.trim();
	const lang = input.lang || 'zh-Hant-HK';
	const isHK = /\.HK$/i.test(symbol);
	const interval = input.interval || '1d';
	const range = input.range || '1y';

	// 1) Planner
	const planPrompt = `你是资深投研的任务规划者。基于用户需求与标的，给出一步一步的研究计划（中文）。
- 输出要包含：研究目标、关键问题列表、需要的数据与来源、风险点、最终交付结构（Markdown章节）。
- 不要输出模型思考，只输出计划文本。\n\n标的: ${symbol}\n用户需求: ${input.prompt}`;
	const plan = await runLLMPlain(planPrompt);

	// 2) Research：工具型代理（首选），失败则回退到SDK
	const queries = [
		`${symbol} 公司 概览`,
		`${symbol} 业绩 指引 行业`,
		`${symbol} 风险 新闻`,
	];
	let research = await researchWithTools(queries, callbacks);
	if (!research?.length) {
	  research = [] as any[];
      const tvly = getTavilyClient();
	  for (const q of queries) {
        const r = await safe(
          () => tvly.search(q, { maxResults: 3, timeRange: 'month' }),
          { query: q, results: [], responseTime: 0, images: [], requestId: '' }
        );
        const items = Array.isArray((r as any)?.results) ? (r as any).results : [];
        for (const it of items) research.push({ title: it.title, link: it.url, snippet: it.content });
	  }
	}

	// 3) Data：并发抓取本地数据源（HK 优先），加入用户区间价序列
	const spCommon = new URLSearchParams({ lang, region: isHK ? 'HK' : 'US' });
	const ovQs = new URLSearchParams(spCommon); ovQs.set('symbol', symbol); ovQs.set('modules', 'price,summaryProfile,assetProfile'); ovQs.set('market', 'zh-Hant-HK/HK');
	const anQs = new URLSearchParams(spCommon); anQs.set('symbol', symbol); anQs.set('market', isHK ? 'hk' : 'us'); anQs.set('modules', 'upgradeDowngradeHistory,earningsHistory,earningsTrend,industryTrend,indexTrend,sectorTrend');
	const owQs = new URLSearchParams(spCommon); owQs.set('symbol', symbol); owQs.set('market', 'zh-Hant-HK/HK'); owQs.set('modules', 'institutionOwnership,fundOwnership,majorDirectHolders,majorHoldersBreakdown,insiderTransactions,insiderHolders,netSharePurchaseActivity');
	const finQs = new URLSearchParams(); finQs.set('symbol', symbol); finQs.set('market', isHK ? 'hk' : 'us');
	const tsQs = new URLSearchParams(); tsQs.set('symbol', symbol); tsQs.set('market', isHK ? 'hk' : 'us'); tsQs.set('types', 'quarterlyMarketCap,trailingMarketCap'); tsQs.set('start', '2023-01-01');
	const pxQs = new URLSearchParams({ symbol, market: 'hk', interval, range });

	const [ov, an, ow, fin, ts, prices] = await Promise.all([
		isHK ? safe(() => fetchJson(`${ORIGIN}/api/innox/hk/overview?${ovQs.toString()}`), {}) : safe(() => fetchJson(`${ORIGIN}/api/innox/yf/screener/discover?count=1&lang=zh-Hant-HK&region=US`), {}),
		isHK ? safe(() => fetchJson(`${ORIGIN}/api/innox/hk/analysis?${anQs.toString()}`), {}) : safe(() => fetchJson(`${ORIGIN}/api/innox/yf/markettime?regions=US`), {}),
		isHK ? safe(() => fetchJson(`${ORIGIN}/api/innox/hk/ownership?${owQs.toString()}`), {}) : Promise.resolve({}),
		isHK ? safe(() => fetchJson(`${ORIGIN}/api/innox/hk/financials/summary?${finQs.toString()}`), {}) : Promise.resolve({}),
		isHK ? safe(() => fetchJson(`${ORIGIN}/api/innox/hk/financials/timeseries?${tsQs.toString()}`), {}) : Promise.resolve({}),
		isHK ? safe(() => fetchJson(`${ORIGIN}/api/innox/hk/prices?${pxQs.toString()}`), {}) : Promise.resolve({}),
	]);

	const quantTs = calcQuantFromTimeseries(ts?.data);
	const quantPx = calcQuantFromPrices(prices?.data);
	const quant = { ...quantTs, ...quantPx, interval, range };

	// 4) Writer：组装 Markdown（明确使用所给价序列与时间窗）
	const writerPrompt = [
		'你是证券分析师，请用中文输出最终Markdown报告。要求：',
		'- 不要输出"模型思考"。',
		'- 结构：# 标题、## 摘要、## 行情与技术、## 基本面、## 估值与增长、## 风险与对策、## 结论、## 参考资料。',
		'- 摘要以要点列出3-6条。',
		'- 使用我提供的 research(搜索引用)、data(本地数据) 与 quant(量化指标)。',
		`- 严格基于用户选择的区间/周期（interval=${interval}, range=${range}）进行技术分析，切勿引入区间外的价格判断。`,
	].join('\n');

	const contextJson = JSON.stringify({ plan, research, data: { ov, an, ow, fin, ts, prices }, quant });
	const md = await runLLMPlain(`${writerPrompt}\n\n标的: ${symbol}\n用户需求: ${input.prompt}\n\n上下文JSON：\n${contextJson}`);

	return { markdown: String(md || ''), artifacts: { plan, research, quant } };
}