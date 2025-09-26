import { CallbackManager } from '@langchain/core/callbacks/manager';
import { runMultiAgentReport } from './report';
import { createChatLLM } from './LLM';
import { getRegisteredTools } from './toolRegistry';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { AgentExecutor, createOpenAIToolsAgent } from 'langchain/agents';
import { HKOverviewTool, HKAnalysisTool, HKOwnershipTool, HKTimeseriesTool, HKPricesTool } from '../tools/hk';
import { ReportPdfTool } from '../tools/reportPdf';
import { ReportDocxTool } from '../tools/reportDocx';
import { ReportPptxTool } from '../tools/reportPptx';
import { EtfCompareTool } from '../tools/etfCompare';

import { ChartFinancialsSummaryTool, IndustryFundamentalsTool } from '../tools/charting';
import { SearchAgentTool } from '../tools/searchAgent';
import { FxRatesTool } from '../tools/fx';
import { TavilySearchTool, TavilyExtractTool, TavilyCrawlTool, TavilyMapTool } from '../tools/tavily';
import { runTavilyResearchAgent } from './tavilyAgent';
import { runCompanyResearchAgent } from './companyResearchAgent';
import { runRiskChallengesAgent } from './riskChallengesAgent';
import { runAnalystInsightsAgent } from './analystInsightsAgent';
import { fetchDCFModel } from '../tools/dcfModel';
import { FundamentalsV11Tool } from '../tools/fundamentalsV11';
import { UrlCheckTool } from '../tools/urlCheck';
import { FundamentalsTimeseriesTool } from '../tools/fundamentalsTimeseries';

function escapeCurlyBraces(input: string): string {
	return String(input || '').replace(/\{/g, '{{').replace(/\}/g, '}}');
}

// 簡單從 Markdown 中提取第一批表格為圖表規格（bar）
function extractTableChartsFromMarkdown(md: string, max: number = 3): any[] {
	const specs: any[] = [];
	const lines = String(md||'').split(/\r?\n/);
	let i = 0;
	while (i < lines.length && specs.length < max) {
		if (/^\|.+\|$/.test(lines[i] || '')) {
			const header = lines[i].split('|').slice(1,-1).map((s)=>s.trim());
			const sep = lines[i+1] || '';
			if (/^\|[-:\s|]+\|$/.test(sep)) {
				const rows: string[][] = [];
				let j = i+2;
				while (j < lines.length && /^\|.+\|$/.test(lines[j]||'')) {
					rows.push(lines[j].split('|').slice(1,-1).map((s)=>s.trim()));
					j++;
				}
				if (header.length >= 2 && rows.length >= 1) {
					const labels = rows.map(r=>r[0]);
					const datasets = [] as any[];
					for (let c=1;c<header.length;c++) {
						const data = rows.map(r=> Number((r[c]||'').toString().replace(/[^0-9.+-]/g,'')) ).map(v=> isFinite(v)? v : 0);
						datasets.push({ label: header[c], data });
					}
					specs.push({ id: `tbl_${specs.length+1}`, engine: 'chartjs', type: 'bar', title: '表格可視化', description: '', data: { labels, datasets }, options: {} });
				}
				i = j; continue;
			}
		}
		i++;
	}
	return specs;
}

// 基於當前狀態自動構建圖表（價格走勢/量化指標）
function generateChartsFromState(s: any, max: number = 4): any[] {
	const out: any[] = [];
	try {
		// 1) 價格走勢（近120個點）
		const prices = Array.isArray(s?.data?.prices?.data) ? s.data.prices.data : s?.data?.prices;
		let pts = Array.isArray(prices)
			? prices.map((r: any) => ({ t: (r.date || r.t || r.time), c: Number(r.close || r.c) }))
				.filter((p: any) => p.t && Number.isFinite(p.c))
				.slice(-120)
		: [];
		// 如本地 data.prices 缺失，嘗試從 tsFundamentals 回退構建價格點
		if (!pts.length) {
			try {
				const ts = s?.tsFundamentals;
				const r = Array.isArray(ts?.timeseries?.result) ? ts.timeseries.result[0] : null;
				const tsArr:number[] = Array.isArray(r?.timestamp) ? r.timestamp : [];
				let closes:number[] = [];
				try { closes = (Array.isArray(r?.indicators?.quote) && r.indicators.quote[0]?.close) ? r.indicators.quote[0].close : []; } catch {}
				const alt:any[] = [];
				for (let i=0;i<Math.min(tsArr.length, closes.length);i++) {
					const t = Number(tsArr[i]); const c = Number(closes[i]);
					if (Number.isFinite(t) && Number.isFinite(c)) alt.push({ t: (t>1e12? t : t*1000), c });
				}
				if (alt.length) {
					alt.sort((a:any,b:any)=> a.t-b.t);
					pts = alt.slice(-120);
				}
			} catch {}
		}
		if (pts.length >= 10 && out.length < max) {
			const labels = pts.map((p:any)=> new Date(p.t).toISOString().slice(0,10));
			const data = pts.map((p:any)=> p.c);
			out.push({ id: 'price_line', engine: 'chartjs', type: 'line', title: '收盤價走勢', description: '', data: { labels, datasets: [{ label: 'Close', data }] }, options: { responsive: true } });
		}
		// 2) 量化指標（柱狀）
		const q = s?.quant || {};
		const metrics: Array<{ k: string; v: number; label: string }> = [];
		if (Number.isFinite(Number(q.percentChange))) metrics.push({ k: 'percentChange', v: Number(q.percentChange), label: '期間漲跌(%)' });
		if (Number.isFinite(Number(q.volatility))) metrics.push({ k: 'volatility', v: Number(q.volatility) * 100, label: '波動率(%)' });
		if (Number.isFinite(Number(q.priceToSMA20))) metrics.push({ k: 'priceToSMA20', v: Number(q.priceToSMA20) * 100, label: '相對SMA20(%)' });
		if (metrics.length && out.length < max) {
			out.push({ id: 'quant_bars', engine: 'chartjs', type: 'bar', title: '量化指標', description: '', data: { labels: metrics.map(m=>m.label), datasets: [{ label: '值', data: metrics.map(m=> Number.isFinite(m.v)? Number(m.v.toFixed(2)) : 0) }] }, options: { } });
		}
		// 3) 分部毛利率趨勢（從 companyMd 或 data.an 提取簡易表格）
		if (out.length < max) {
			const gmTable = extractGmSeriesFromState(s);
			if (gmTable && gmTable.labels?.length && Array.isArray(gmTable.datasets) && gmTable.datasets.length) {
				out.push({ id: 'segment_gm', engine: 'chartjs', type: 'line', title: '分部毛利率趨勢', description: '', data: gmTable, options: { } });
			}
		}
		// 4) 現金流橋接（CFO/CFI/CFF）
		if (out.length < max) {
			const cf = extractCashflowBridgeFromState(s);
			if (cf) {
				out.push({ id: 'cf_bridge', engine: 'chartjs', type: 'bar', title: '現金流橋接', description: '', data: { labels: cf.labels, datasets: [{ label: '現金流', data: cf.values }] }, options: { } });
			}
		}
		// 5) 估值敏感性（簡化矩陣為條形組）
		if (out.length < max) {
			const sens = extractValuationSensitivityFromState(s);
			if (sens) {
				out.push({ id: 'valuation_sensitivity', engine: 'chartjs', type: 'bar', title: '估值敏感性（WACC×增速）', description: '', data: { labels: sens.labels, datasets: sens.datasets }, options: { } });
			}
		}
	} catch {}
	return out.slice(0, max);
}

function extractGmSeriesFromState(s:any): { labels: string[]; datasets: Array<{ label: string; data: number[] }> } | null {
	try {
		// 嘗試從 companyMd 中解析 "分部毛利率" 表格（簡單正則，失敗則返回 null）
		const md = String(s?.companyMd || '');
		const block = md.split(/\n##/).find(sec => /毛利率|分部|板塊/.test(sec || '')) || '';
		const lines = block.split(/\r?\n/).filter(Boolean);
		const tableStart = lines.findIndex(l=> /^\|.+\|$/.test(l));
		if (tableStart >= 0 && lines[tableStart+1] && /^\|[-:\s|]+\|$/.test(lines[tableStart+1])) {
			const header = lines[tableStart].split('|').slice(1,-1).map(t=>t.trim());
			const rows = [] as string[][];
			for (let i=tableStart+2;i<lines.length;i++) { if (!/^\|.+\|$/.test(lines[i])) break; rows.push(lines[i].split('|').slice(1,-1).map(t=>t.trim())); }
			const labels = rows.map(r=> r[0]);
			const datasets: any[] = [];
			for (let c=1;c<header.length;c++) {
				const data = rows.map(r=> Number(String(r[c]||'').replace(/[^0-9.+-]/g,'') ));
				datasets.push({ label: header[c], data: data.map(v=> isFinite(v)? v : 0) });
			}
			if (labels.length && datasets.length) return { labels, datasets };
		}
	} catch {}
	return null;
}

function extractCashflowBridgeFromState(s:any): { labels: string[]; values: number[] } | null {
	try {
		const an = s?.data?.an?.data || s?.data?.an || {};
		const cf = an?.cashflow || an?.statements?.cashflow || null;
		if (!cf) return null;
		// 期內淨現金 = CFO + CFI + CFF（簡化）
		const CFO = Number(cf?.operating ?? cf?.cfo ?? 0);
		const CFI = Number(cf?.investing ?? cf?.cfi ?? 0);
		const CFF = Number(cf?.financing ?? cf?.cff ?? 0);
		return { labels: ['CFO','CFI','CFF'], values: [CFO, CFI, CFF].map(v=> Number.isFinite(v)? Number(v.toFixed(2)) : 0) };
	} catch { return null; }
}

function extractValuationSensitivityFromState(s:any): { labels: string[]; datasets: Array<{ label: string; data: any[] }>; options?: any } | null {
	try {
		const vdata = s?.valuationData || {};
		const baseVal = Number(vdata?.base?.revenueTTM || 0);
		if (!Number.isFinite(baseVal) || baseVal <= 0) return null;
		const margin = Number(vdata?.base?.profitMarginTTM ?? vdata?.base?.operatingMarginTTM ?? 0.15);
		const fcf = baseVal * margin; // 近似
		// 可配置參數區間（環境變量）
		const WMIN = Number(process.env.WACC_MIN || 0.08);
		const WMAX = Number(process.env.WACC_MAX || 0.12);
		const WSTEP = Number(process.env.WACC_STEP || 0.005);
		const GMIN = Number(process.env.G_MIN || 0.02);
		const GMAX = Number(process.env.G_MAX || 0.04);
		const GSTEP = Number(process.env.G_STEP || 0.0025);
		const waccArr:number[] = []; for (let w=WMIN; w<=WMAX+1e-9; w+=WSTEP) waccArr.push(Number(w.toFixed(6)));
		const gArr:number[] = []; for (let g=GMIN; g<=GMAX+1e-9; g+=GSTEP) gArr.push(Number(g.toFixed(6)));
		const rows:any[] = [];
		let evMin = Number.POSITIVE_INFINITY, evMax = 0;
		for (const w of waccArr) {
			for (const g of gArr) {
				const denom = Math.max(0.001, (w - g));
				const ev = Number((fcf / denom).toFixed(2));
				evMin = Math.min(evMin, ev); evMax = Math.max(evMax, ev);
				rows.push({ w, g, ev });
			}
		}
		const norm = (v:number) => {
			if (!isFinite(v) || !isFinite(evMin) || !isFinite(evMax) || evMax<=evMin) return 6;
			const r = (v - evMin) / Math.max(1e-6, (evMax - evMin));
			return Number((2 + 8*r).toFixed(2)); // 半徑 2~10
		};
		const points = rows.map(({w,g,ev}) => ({ x: Number((w*100).toFixed(2)), y: Number((g*100).toFixed(2)), r: norm(ev), v: ev }));
		// 基線（CAPM）：rf + beta*ERP
		const rf = Number(process.env.RF || 0.03);
		const erp = Number(process.env.ERP || 0.05);
		const beta = Number(vdata?.base?.beta || 1);
		const baseWacc = Math.max(0.01, Number((rf + beta * erp).toFixed(4)));
		const baseG = Number(vdata?.base?.qRevYoY ?? 0.03);
		return { labels: ['WACC% vs g%'], datasets: [{ label: 'EV(近似)', data: points }], options: { meta: { evMin, evMax, baseWacc: Number((baseWacc*100).toFixed(2)), baseG: Number((baseG*100).toFixed(2)), grid: { w: waccArr.length, g: gArr.length } } } };
	} catch { return null; }
}

// 返回僅包含需要在 Agent 之間傳遞的精簡摘要
function lightSummaries(flow: any[]): any[] {
	const arr = Array.isArray(flow) ? flow : [];
	return arr.map((it: any) => ({
		agent: it?.agent,
		task: it?.task,
		summary: it?.summary,
		instructions: it?.instructions
	}));
}

// 產生 Supervisor 用的摘要（避免在 Agent 間傳遞長文本）
async function summarizeForSupervisor(createRole: (role: string) => any, text: string): Promise<string> {
	try {
		const llm = createRole('summarizer');
		const prompt = ChatPromptTemplate.fromMessages([
			['system', '你是任務總結器，將長文本壓縮為最多5條要點，保留關鍵結論與數據，不要贅述。'],
			['human', escapeCurlyBraces(`請總結以下輸出：\n${String(text || '').slice(0, 8000)}`)]
		]);
		const res: any = await llm.invoke(await prompt.formatMessages({}));
		return String(res?.content || '').slice(0, 2000);
	} catch {
		return String(text || '').slice(0, 500);
	}
}

// 本地路由決策：在無單點模式下由當前 Agent 決定下一步
async function decideNext(createRole: (role: string) => any, inputPrompt: string, s: any, currentAgent: string): Promise<{ next: string; instructions: string; reasoning: string; }> {
	const llm = createRole('router');
	const prompt = ChatPromptTemplate.fromMessages([
		['system', escapeCurlyBraces('你是任務路由器。在上下文有限條件下，根據當前Agent產出與用戶問題，選擇下一步：STRUCTURED_QUERY | ANALYTICS | RISK | FINISH。請輸出JSON {"next","instructions","reasoning"}。每次只選一個。')],
		['human', escapeCurlyBraces(`用戶問題：${inputPrompt}`)],
		['human', escapeCurlyBraces(`當前Agent：${currentAgent}`)],
		['human', escapeCurlyBraces(`上游摘要：${JSON.stringify(lightSummaries(s.flowSummaries || []))}`)],
		['human', escapeCurlyBraces(`量化：${JSON.stringify(s.quant || {})}`)],
		['human', escapeCurlyBraces(`對比：${JSON.stringify(s.compare || {})}`)]
	]);
	try {
		const res: any = await llm.invoke(await prompt.formatMessages({}));
		const j = JSON.parse(String(res?.content || '{}'));
		return { next: String(j.next || 'FINISH').toUpperCase(), instructions: String(j.instructions || ''), reasoning: String(j.reasoning || '') };
	} catch {
		return { next: 'FINISH', instructions: '', reasoning: '' };
	}
}

function mapByHandoffTo(s: any): string {
	const n = String(s?.handoffTo || '').toUpperCase();
	if (n === 'STRUCTURED_QUERY') return 'structuredQueryNode';
	if (n === 'ANALYTICS') return 'analyticsAgentNode';
	if (n === 'RISK') return 'riskAgentNode';
	return 'finalAnswerNode';
}

export interface GraphInput {
	symbol: string;
	interval?: string;
	range?: string;
	lang?: string;
	prompt: string;
	maxRounds?: number;
	maxSupervisorTurns?: number;
	maxSteps?: number;
	noSupervisor?: boolean;
}

export interface GraphCallbacks {
	onEvent?: (e: { type: string; data?: any }) => void;
}

function emit(hooks: GraphCallbacks | undefined, type: string, data?: any) {
	try {
		// 增強事件數據，添加中文描述和上下文信息
		const enhancedData = { ...data };
		
		// 添加時間戳
		enhancedData.timestamp = Date.now();
		
		// 根據事件類型添加中文描述
		switch (type) {
			case 'start':
				enhancedData.description = '開始分析任務';
				break;
			case 'planner:start':
				enhancedData.description = '規劃器：開始制定分析計劃';
				break;
			case 'planner:done':
				enhancedData.description = '規劃器：分析計劃已完成';
				enhancedData.itemCount = enhancedData.planLength || 0;
				break;
			case 'research:start':
				enhancedData.description = '研究：開始收集資料';
				break;
			case 'research:done':
				enhancedData.description = '研究：資料收集完成';
				enhancedData.contentLength = enhancedData.length || 0;
				break;
			case 'crawler:start':
				enhancedData.description = '開始閲讀網頁';
				break;
			case 'crawler:done':
				enhancedData.description = '閲讀網頁完成';
				enhancedData.urlCount = enhancedData.urls || 0;
				enhancedData.fetchedCount = enhancedData.fetched || 0;
				break;
			case 'data:start':
				enhancedData.description = '數據：開始處理數據';
				break;
			case 'data:done':
				enhancedData.description = '數據：數據處理完成';
				enhancedData.market = enhancedData.market || 'unknown';
				break;
			case 'quant:start':
				enhancedData.description = '量化：開始數據分析';
				break;
			case 'quant:done':
				enhancedData.description = '量化：數據分析完成';
				enhancedData.metricsCount = Array.isArray(enhancedData.metrics) ? enhancedData.metrics.length : 0;
				break;
			case 'analytics:start':
				enhancedData.description = '分析：開始深度分析';
				break;
			case 'analytics:done':
				enhancedData.description = '分析：深度分析完成';
				enhancedData.contentLength = enhancedData.length || 0;
				break;
			case 'risk:start':
				enhancedData.description = '風險：開始評估風險';
				break;
			case 'risk:done':
				enhancedData.description = '風險：風險評估完成';
				enhancedData.contentLength = enhancedData.length || 0;
				break;
			case 'writer:start':
				enhancedData.description = '撰寫：開始撰寫報告';
				break;
			case 'writer:done':
				enhancedData.description = '撰寫：報告撰寫完成';
				enhancedData.contentLength = enhancedData.draftLength || 0;
				break;
			case 'review:start':
				enhancedData.description = '審核：開始審核報告';
				break;
			case 'review:done':
				enhancedData.description = '審核：報告審核完成';
				enhancedData.notesCount = enhancedData.notesLength || 0;
				break;
			case 'complete':
				enhancedData.description = '任務完成';
				break;
			case 'supervisor:decision':
				enhancedData.description = '決策：下一步';
				enhancedData.nextStep = enhancedData.next || '繼續';
				enhancedData.stepCount = enhancedData.step || 0;
				break;
			case 'tool:start':
				const toolName = enhancedData.name || '';
				const query = enhancedData.input?.q || enhancedData.input?.query || '';
				if (toolName === 'tavily_search') {
					enhancedData.description = `搜索：${query ? (query.length > 80 ? query.slice(0, 80) + '...' : query) : '相關資訊'}`;
				} else if (toolName === 'tavily_extract') {
					enhancedData.description = `提取：${query ? (query.length > 80 ? query.slice(0, 80) + '...' : query) : '網頁內容'}`;
				} else if (toolName === 'tavily_crawler') {
					enhancedData.description = `爬取：${query ? (query.length > 80 ? query.slice(0, 80) + '...' : query) : '網站內容'}`;
				} else if (toolName === 'fundamentals_v11') {
					enhancedData.description = `獲取財務數據：${enhancedData.input?.symbols || ''}`;
				} else if (toolName === 'fundamentals_timeseries') {
					enhancedData.description = `獲取時序數據：${enhancedData.input?.symbol || ''}`;
				} else if (toolName === 'url_check') {
					enhancedData.description = `檢查鏈接：${Array.isArray(enhancedData.input?.urls) ? enhancedData.input.urls.length : 0} 個URL`;
				} else {
					enhancedData.description = `工具啟動：${toolName}`;
				}
				break;
			case 'tool:end':
				const endToolName = enhancedData.name || '';
				if (endToolName === 'tavily_search') {
					const resultCount = Array.isArray(enhancedData.output?.results) ? enhancedData.output.results.length : 0;
					enhancedData.description = `搜索完成：找到 ${resultCount} 條結果`;
				} else if (endToolName === 'tavily_extract') {
					enhancedData.description = `提取完成：網頁內容已解析`;
				} else if (endToolName === 'tavily_crawler') {
					enhancedData.description = `爬取完成：網站內容已獲取`;
				} else if (endToolName === 'fundamentals_v11') {
					enhancedData.description = `財務數據獲取完成`;
				} else if (endToolName === 'fundamentals_timeseries') {
					enhancedData.description = `時序數據獲取完成`;
				} else if (endToolName === 'url_check') {
					enhancedData.description = `鏈接檢查完成`;
				} else {
					enhancedData.description = `工具完成：${endToolName}`;
				}
				break;
			case 'agent:message': {
				const t = String(enhancedData?.content || '');
				enhancedData.description = t ? (`消息：${t.slice(0, 80)}`) : '消息';
				break;
			}
			case 'agent:action': {
				const tool = String(enhancedData?.tool || '');
				const ti = enhancedData?.input ? JSON.stringify(enhancedData.input).slice(0,80) : '';
				enhancedData.description = tool ? (`調用工具：${tool} ${ti}`) : '調用工具';
				break;
			}
			case 'log': {
				const msg = String(enhancedData?.data?.message || enhancedData?.message || '');
				enhancedData.description = msg ? (`日誌：${msg}`) : '日誌';
				break;
			}
			case 'handoff': {
				const from = enhancedData?.from || '';
				const next = enhancedData?.next || '';
				enhancedData.description = `切換代理：${from} → ${next}`;
				break;
			}
			case 'enrich:log':
			case 'analytics:log':
			case 'risk:log': {
				const m = String(enhancedData?.error || enhancedData?.message || '');
				enhancedData.description = m ? (`補充：${m}`) : '補充檢索';
				break;
			}
		}
		
		// 發送增強後的事件
		hooks?.onEvent?.({ type, data: enhancedData });
	} catch {}
}

function loadLangGraph(): any | null {
	try {
		const req: any = eval('require');
		return req('@langchain/langgraph');
	} catch { return null; }
}

function loadPromptJson(name: string): any {
	try {
		const req: any = eval('require');
		return req(`./prompts/${name}.json`);
	} catch { return { profile: { language: '繁體中文' } }; }
}

async function fetchJson(url: string): Promise<any> { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }

export async function runGraphReport(input: GraphInput, hooks?: GraphCallbacks, callbacks?: ReturnType<typeof CallbackManager.fromHandlers> | any[]) {
	const graphLib = loadLangGraph();
	if (!graphLib) {
		emit(hooks, 'planner:start');
		const res = await runMultiAgentReport({ symbol: input.symbol, interval: input.interval, range: input.range, lang: input.lang, prompt: input.prompt }, callbacks);
		emit(hooks, 'complete', { fallback: true });
		return res;
	}

	const { StateGraph, START, END, Annotation } = graphLib as any;

	const State = Annotation.Root({
		symbol: Annotation(), interval: Annotation(), range: Annotation(), lang: Annotation(),
		plan: Annotation(), research: Annotation(), data: Annotation(), quant: Annotation(), compare: Annotation(),
		draft: Annotation(), review: Annotation(), done: Annotation(), round: Annotation(),
		svCount: Annotation(), stepCount: Annotation(), svLoopDone: Annotation(), wroteCount: Annotation(),
		publishingPlan: Annotation(), published: Annotation(), handoffTo: Annotation(),
		flowSummaries: Annotation({ reducer: (x: any[], y: any[]) => ([] as any[]).concat(x || [], y || []), default: () => [] }), finalAnswer: Annotation(), noSupervisor: Annotation(), supervisor: Annotation(),
		styledDoc: Annotation(), chartSpecs: Annotation(), now: Annotation(),
		planItems: Annotation(), runSQ: Annotation(), runAnalytics: Annotation(), runRisk: Annotation(), agentInstructions: Annotation(),
		refinedPrompt: Annotation(), needProfile: Annotation(), questionAnalysis: Annotation(),
		extFundamentals: Annotation(), expansionMd: Annotation(),
		searchPlan: Annotation(),
		peerSymbols: Annotation(), extFundamentalsPeers: Annotation(),
		citations: Annotation(),
		qLoops: Annotation(),
		reportOutline: Annotation(), reportDirection: Annotation(), primarySymbols: Annotation(),
		chartPlan: Annotation(),
		intentFocus: Annotation(), needSymbol: Annotation(), keywords: Annotation(),
		coreQuestions: Annotation(), mustSections: Annotation(),
		frameworksMd: Annotation(),
	});

	const registeredTools = getRegisteredTools();
	const tools = [
		// 統一使用 Tavily 作為主要搜索/抽取/爬取
		new TavilySearchTool(), new TavilyExtractTool(), new TavilyCrawlTool(), new TavilyMapTool(),
		new EtfCompareTool(),
		new ReportPdfTool(), new ReportDocxTool(), new ReportPptxTool(),
		new SearchAgentTool(), new FxRatesTool(),
		...registeredTools,
		new HKOverviewTool(), new HKAnalysisTool(), new HKOwnershipTool(), new HKTimeseriesTool(), new HKPricesTool(),
		new FundamentalsV11Tool(),
		new FundamentalsTimeseriesTool(),
		new UrlCheckTool(),
		// PDF 解析回退
		new (require('../tools/pdfExtract').PdfExtractTool)(),
		// PDF AI 摘要（使用 NextFlow file_url）
		new (require('../tools/pdfAiTool').PdfAiTool)()
	];

	const baseCallbacks = CallbackManager.fromHandlers({
		handleLLMNewToken: async (token) => emit(hooks, 'agent:message', { content: token }),
		handleToolStart: async (tool, input) => emit(hooks, 'tool:start', { name: (tool as any)?.name || '', input }),
		handleToolEnd: async (output, tool) => emit(hooks, 'tool:end', { name: (tool as any)?.name || '', output }),
		// 補充：推送 Agent 動作（包含工具名稱與輸入）
		handleAgentAction: async (action: any) => emit(hooks, 'agent:action', { tool: (action as any)?.tool, input: (action as any)?.toolInput })
	});

	// 累計 token 用量（跨節點）
	const tokenTotals = { prompt: 0, completion: 0, total: 0 } as { prompt: number; completion: number; total: number };
	const tavilyStats = { calls: 0, results: 0 } as { calls: number; results: number };
	(baseCallbacks as any).handleLLMEnd = async (out: any) => {
		try {
			const usage = (out?.llmOutput?.tokenUsage) || out?.llmOutput?.usage || out?.usage || out?.response_metadata?.token_usage || {};
			const prompt = Number(usage?.promptTokens ?? usage?.prompt ?? usage?.input_tokens ?? 0) || 0;
			const completion = Number(usage?.completionTokens ?? usage?.completion ?? usage?.output_tokens ?? 0) || 0;
			const total = Number(usage?.totalTokens ?? usage?.total ?? prompt + completion) || (prompt + completion);
			tokenTotals.prompt += prompt; tokenTotals.completion += completion; tokenTotals.total += total;
			emit(hooks, 'token:usage', { ...tokenTotals });
		} catch {}
	};

	function createRoleLLM(role: string) {
		const roleCallbacks = CallbackManager.fromHandlers({
			handleLLMNewToken: async (token) => emit(hooks, `${role}:message`, { role, content: token }),
			handleToolStart: async (tool, input) => emit(hooks, 'tool:start', { role, name: (tool as any)?.name || '', input }),
			handleToolEnd: async (output, tool) => emit(hooks, 'tool:end', { role, name: (tool as any)?.name || '', output }),
			// 角色級別的 Agent 動作
			handleAgentAction: async (action: any) => emit(hooks, 'agent:action', { role, tool: (action as any)?.tool, input: (action as any)?.toolInput })
		});
		return createChatLLM({ callbacks: [roleCallbacks, baseCallbacks, ...(Array.isArray(callbacks) ? callbacks : (callbacks ? [callbacks] : []))] });
	}

	const maxSupervisorTurns = Math.min(Math.max(Number(input.maxSupervisorTurns || 3), 1), 10);
	const maxSteps = Math.min(Math.max(Number(input.maxSteps || 40), 10), 200);

	const supCfg = loadPromptJson('supervisor');
	const plannerCfg = loadPromptJson('planner');
	const researchCfg = loadPromptJson('research');
	const writerCfg = loadPromptJson('writer');
	const reviewerCfg = loadPromptJson('reviewer');
	const dataCfg = loadPromptJson('data');
	const quantCfg = loadPromptJson('quant');

	const graph = new StateGraph(State)
		.addNode('timeInitNode', async (_s:any) => {
			const d = new Date();
			const iso = d.toISOString();
			const tzOffsetMin = -d.getTimezoneOffset();
			emit(hooks, 'now:init', { iso, tzOffsetMin });
			try { emit(hooks, 'log', { data: { message: `tavily_key: ${process.env.TAVILY_API_KEY ? 'present' : 'missing'}` } }); } catch {}
			return { now: { iso, tzOffsetMin } };
		})
		.addNode('questionAnalysisNode', async (s:any) => {
			emit(hooks, 'question:start');
			const llm = createRoleLLM('question');
			const prompt = ChatPromptTemplate.fromMessages([
				['system', escapeCurlyBraces('你是問題分析與需求澄清Agent。許多用戶問題含糊，請在不追問的前提下推斷需求並結構化。只輸出JSON：{"refinedPrompt":"...","needProfile":{"painPoints":[],"goals":[],"constraints":[],"audience":"","deliverable":"研究報告","tone":"專業、可落地","languages":["zh-Hant-HK"],"timeHorizon":"短-中期","metrics":[]},"assumptions":[],"questions":[],"intentFocus":"macro|industry|company|comparison|policy|theme|other","needSymbol":false,"keywords":[],"coreQuestions":["用戶真正想解答的具體問題"],"mustSections":["需要覆蓋的章節或主題"]}。不得輸出多餘文字。')],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`原始用戶輸入：${String(input.prompt || '')}`)],
				['human', escapeCurlyBraces(`若有標的：${String(s?.symbol||'')}`)]
			]);
			let refinedPrompt = String(input.prompt || '');
			let needProfile:any = {};
			let analysis:any = {};
			let intentFocus = '';
			let needSymbol = false;
			let keywords:string[] = [];
			let coreQuestions:string[] = [];
			let mustSections:string[] = [];
			try {
				const r:any = await llm.invoke(await prompt.formatMessages({}));
				let j:any = {}; try { j = JSON.parse(String(r?.content||'{}')); } catch {}
				if (j && typeof j === 'object') {
					analysis = j;
					if (j.refinedPrompt) refinedPrompt = String(j.refinedPrompt);
					if (j.needProfile) needProfile = j.needProfile;
					if (j.intentFocus) intentFocus = String(j.intentFocus).toLowerCase();
					if (typeof j.needSymbol === 'boolean') needSymbol = !!j.needSymbol;
					if (Array.isArray(j.keywords)) keywords = j.keywords.slice(0,10).map(String);
					if (Array.isArray(j.coreQuestions)) coreQuestions = j.coreQuestions.slice(0,8).map(String);
					if (Array.isArray(j.mustSections)) mustSections = j.mustSections.slice(0,8).map(String);
				}
			} catch {}
			const summary = await summarizeForSupervisor(createRoleLLM, `${refinedPrompt}\n${JSON.stringify(needProfile).slice(0,800)}`);
			const updated = [ ...(s.flowSummaries||[]), { agent: 'Question Analysis Agent', task: '問題分析與澄清', summary } ];
			emit(hooks, 'question:done', { refined: refinedPrompt.length });
			return { refinedPrompt, needProfile, questionAnalysis: analysis, intentFocus, needSymbol, keywords, coreQuestions, mustSections, flowSummaries: updated };
		})
		.addNode('outlinePlannerNode', async (s:any) => {
			emit(hooks, 'outline:start');
			const llm = createRoleLLM('outline');
			const prompt = ChatPromptTemplate.fromMessages([
				['system', escapeCurlyBraces('你是"投資報告提綱規劃師"。根據用戶問題與需求畫像，確定研究方向（宏觀/行業/公司/主題/多標的對比等）、核心標的代碼（最多5個，含主標）、核心假設與風險點，並輸出正式提綱。僅輸出JSON：{"direction":"...","symbols":["0700.HK",...],"outline":["一、...","二、..."],"chartPlan":["價格走勢","ROE對比","估值敏感性"],"notes":"..."}。')],
				['human', escapeCurlyBraces(`refinedPrompt=${(s?.refinedPrompt)||''}`)],
				['human', escapeCurlyBraces(`needProfile=${JSON.stringify(s?.needProfile||{})}`)]
			]);
			try {
				const r:any = await llm.invoke(await prompt.formatMessages({}));
				let j:any = {}; try { j = JSON.parse(String(r?.content||'{}')); } catch {}
				const direction = String(j?.direction||'');
				const symbols = Array.isArray(j?.symbols)? j.symbols.slice(0,5) : [];
				const outline = Array.isArray(j?.outline)? j.outline : [];
				const planRaw = Array.isArray(j?.chartPlan)? j.chartPlan : [];
				// 正規化圖表計劃：限定鍵值
				const allowed = new Set(['PRICE','ROE_PEERS','PE_PEERS','PS_PEERS','PB_PEERS','CF_BRIDGE','VALUATION_SENS']);
				const chartPlan = planRaw
					.map((x:any)=> String(x||'').toUpperCase())
					.filter((x:string)=> allowed.has(x));
				emit(hooks,'outline:done',{ direction, symbols: symbols.length, items: outline.length, charts: chartPlan.length });
				return { reportDirection: direction, primarySymbols: symbols, reportOutline: outline, chartPlan };
			} catch (e) { emit(hooks,'outline:error',{ error: String(e) }); return {}; }
		})
		.addNode('planner', async (s: any) => { 
			emit(hooks, 'planner:start');
			const llm = createRoleLLM('planner');
			const plannerPrompt = ChatPromptTemplate.fromMessages([
				['system', String(plannerCfg?.profile?.description || '你是規劃師')],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`問題分析（needProfile）：${JSON.stringify(s?.needProfile||{})}`)],
				['human', escapeCurlyBraces(`方向/標的：${JSON.stringify({ direction: s?.reportDirection||'', symbols: s?.primarySymbols||[] })}`)],
				['human', escapeCurlyBraces(`建議提綱：${JSON.stringify(s?.reportOutline||[])}`)],
				['human', escapeCurlyBraces(`請為以下投資問題制定研究計劃：\n標的: ${s.symbol}\n需求: ${(s?.refinedPrompt)|| input.prompt}`)]
			]);
			const response = await llm.invoke(await plannerPrompt.formatMessages({}));
			const plan = String(response?.content || '');
			emit(hooks, 'planner:done', { planLength: plan.length });
			let handoffTo = s?.handoffTo; let supervisor:any = s?.supervisor;
			if (s?.noSupervisor) {
				const dec = await decideNext(createRoleLLM, input.prompt, { ...s, plan }, 'planner');
				handoffTo = dec.next; supervisor = { next: dec.next, instructions: dec.instructions, reasoning: dec.reasoning };
				emit(hooks, 'handoff', { from: 'planner', next: handoffTo });
			}
			return { plan, flowSummaries: [], handoffTo, supervisor };
		})
		.addNode('taskPlannerNode', async (s:any) => {
			emit(hooks, 'planner:tasks');
			const llm = createRoleLLM('supervisor');
			const prompt = ChatPromptTemplate.fromMessages([
				['system', escapeCurlyBraces('你是任務規劃與分配Agent，根據用戶問題與時間，輸出JSON {"tasks": ["STRUCTURED_QUERY","ANALYTICS","RISK"], "instructionsByAgent": {"STRUCTURED_QUERY":"...","ANALYTICS":"...","RISK":"..."}}。最多3個任務，按需要選擇。')],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`精煉需求：${(s?.refinedPrompt)|| input.prompt}`)],
				['human', escapeCurlyBraces(`用戶畫像：${JSON.stringify(s?.needProfile||{})}`)],
				['human', escapeCurlyBraces(`用戶問題：${input.prompt}`)]
			]);
			let tasks:string[] = []; let instructionsByAgent:any = {};
			try { const r:any = await llm.invoke(await prompt.formatMessages({})); const j = JSON.parse(String(r?.content||'{}')); if (Array.isArray(j.tasks)) tasks = j.tasks; if (j.instructionsByAgent) instructionsByAgent = j.instructionsByAgent; } catch {}
			const runSQ = tasks.includes('STRUCTURED_QUERY'); const runAnalytics = tasks.includes('ANALYTICS'); const runRisk = tasks.includes('RISK');
			return { planItems: tasks, runSQ, runAnalytics, runRisk, agentInstructions: instructionsByAgent };
		})
		.addNode('supervisorNode', async (s: any) => {
			// 决策：STRUCTURED_QUERY | ANALYTICS | RISK | FINISH
			const llm = createRoleLLM('supervisor');
			const prompt = ChatPromptTemplate.fromMessages([
				['system', escapeCurlyBraces('你是金融問答系統的指揮官。根據用戶問題與已完成子任務摘要，選擇下一步：STRUCTURED_QUERY | ANALYTICS | RISK | FINISH。每次只選一個。輸出JSON {"next","instructions","reasoning"}。若當前沒有明確標的(symbol)，不得選擇 ANALYTICS 或 RISK。')],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`用戶問題：${input.prompt}`)],
				['human', escapeCurlyBraces(`已知摘要：${JSON.stringify(lightSummaries(s.flowSummaries || []))}`)]
			]);
			const res: any = await llm.invoke(await prompt.formatMessages({}));
			let next = 'FINISH', instructions = '', reasoning = '';
			try { const j = JSON.parse(String(res?.content||'{}')); next = String(j.next||'FINISH').toUpperCase(); instructions = String(j.instructions||''); reasoning = String(j.reasoning||''); } catch {}
			const svCount = Number(s?.svCount || 0) + 1;
			if (svCount >= maxSupervisorTurns) next = 'FINISH';
			emit(hooks, 'supervisor:decision', { next, instructions, reasoning, svCount });
			const updated = [ ...(s.flowSummaries||[]), { agent: 'Supervisor', task: next, summary: reasoning, instructions } ];
			const svLoopDone = next === 'FINISH' ? true : false;
			return { supervisor: { next, instructions }, svCount, svLoopDone, flowSummaries: updated };
		})
		.addNode('structuredQueryNode', async (s: any) => {
			emit(hooks, 'log', { data: { message: 'structured: using tools => tavily_search/tavily_extract/tavily_crawl/tavily_map' } });
			emit(hooks, 'research:start');
			const llm = createRoleLLM('structured');
			const plan = s?.searchPlan || await buildDynamicSearchPlan(s);
			const prompt = ChatPromptTemplate.fromMessages([
				['system', '你是結構化查詢Agent，將自然語言轉為可執行的查詢，必須優先使用 tavily_search/tavily_extract/tavily_crawl/tavily_map 與 pdf_extract 取得真實來源（監管/交易所/公司IR/主流媒體/晨星/權威研究）。請覆蓋：最新新聞/公告、行業趨勢、同業對比、估值/風險要點；收集能支持 SWOT/五力/PESTEL 的素材。若為港股，優先調用 fundamentals_v11 交叉驗證。輸出簡潔結論與來源清單（標題+URL），來源盡量≥20。如 intentFocus 不為 company/industry，避免與公司基本面無關的展開。'],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`上游摘要：${JSON.stringify(lightSummaries(s.flowSummaries || []))}`)],
				['human', escapeCurlyBraces(`精煉需求：${(s?.refinedPrompt)|| input.prompt}`)],
				['human', escapeCurlyBraces(`用戶畫像：${JSON.stringify(s?.needProfile||{})}`)],
				['human', escapeCurlyBraces(`方向/標的：${JSON.stringify({ direction: s?.reportDirection||'', symbols: s?.primarySymbols||[] })}`)],
				['human', escapeCurlyBraces(`搜索計劃JSON：${JSON.stringify(plan).slice(0, 3000)}`)],
				['human', escapeCurlyBraces(`intentFocus=${String(s?.intentFocus||'')}; keywords=${JSON.stringify(s?.keywords||[])}。若 intentFocus ∈ {macro,policy,theme}，請聚焦宏觀/政策/主題層面的權威資料與數據；不得強行拓展到公司財報或個體基本面。`)],
				['human', escapeCurlyBraces(`指令：${String((s?.agentInstructions?.STRUCTURED_QUERY)|| s?.supervisor?.instructions || '')}`)],
				['human', escapeCurlyBraces(`目標標的：${s.symbol}；用戶問題：${(s?.refinedPrompt)|| input.prompt}；請先查明事實（如停牌原因、公告等），再用自然語言總結。`)],
				['placeholder', '{agent_scratchpad}']
			]);
			try {
				const agent = await createOpenAIToolsAgent({ llm, tools, prompt });
				const executor = new AgentExecutor({ agent, tools, maxIterations: 10 });
				const result = await executor.invoke({ input: '開始查詢並輸出結論與來源。' });
				const out = String(result?.output || '');
				emit(hooks, 'research:done', { structured: true, length: out.length });
				const summary = await summarizeForSupervisor(createRoleLLM, out);
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Structured Query Agent', task: '事實查詢', summary, raw: out } ];
				let handoffTo = s?.handoffTo; let supervisor:any = s?.supervisor;
				if (s?.noSupervisor) {
					const dec = await decideNext(createRoleLLM, input.prompt, { ...s, research: out, flowSummaries: updated }, 'structured');
					handoffTo = dec.next; supervisor = { next: dec.next, instructions: dec.instructions, reasoning: dec.reasoning };
					emit(hooks, 'handoff', { from: 'structured', next: handoffTo });
				}
				return { research: out, flowSummaries: updated, handoffTo, supervisor, searchPlan: plan };
			} catch (e) {
				emit(hooks, 'research:error', { error: String(e) });
				const err = `查詢錯誤：${e}`;
				const summary = await summarizeForSupervisor(createRoleLLM, err);
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Structured Query Agent', task: '事實查詢', summary, raw: err } ];
				let handoffTo = s?.handoffTo; let supervisor:any = s?.supervisor;
				if (s?.noSupervisor) {
					const dec = await decideNext(createRoleLLM, input.prompt, { ...s, research: err, flowSummaries: updated }, 'structured');
					handoffTo = dec.next; supervisor = { next: dec.next, instructions: dec.instructions, reasoning: dec.reasoning };
					emit(hooks, 'handoff', { from: 'structured', next: handoffTo });
				}
				return { research: err, flowSummaries: updated, handoffTo, supervisor, searchPlan: plan };
			}
		})
		.addNode('crawlerAgentNode', async (s:any) => {
			emit(hooks, 'log', { data: { message: 'crawler: will call tavily_map + tavily_extract, pdf_extract fallback' } });
			emit(hooks, 'crawler:start');
			// 從 research 或上游摘要中抽取URL，使用 tavily_map 擴展，再用 tavily_extract 批量提取正文，PDF 連結用 pdf_extract 回退
			const text = String(s?.research || '');
			const urlRegex = /(https?:\/\/[^\s)]+)\/??/gi;
			const seed = Array.from(new Set(Array.from(text.matchAll(urlRegex)).map(m=>m[1]).slice(0,10)));
			let urls: string[] = [...seed];
			// 先用 map 擴增（取第一個域名）
			try {
				const mapIdx = tools.findIndex((t:any)=> t?.name === 'tavily_map');
				if (mapIdx >= 0 && seed.length > 0) {
					const u = new URL(seed[0]);
					const site = `${u.protocol}//${u.hostname}`;
					const mapTool:any = tools[mapIdx];
					const mapStr = await mapTool.invoke({ url: site, instructions: 'Find investor relations, earnings, regulatory and product pages', maxDepth: 2, limit: 60, allowExternal: false });
					let mapped:any = {}; try { mapped = JSON.parse(String(mapStr||'{}')); } catch {}
					const extra = Array.isArray(mapped?.results) ? mapped.results.slice(0, 40) : [];
					urls = Array.from(new Set([...urls, ...extra]));
				}
			} catch {}
			if (urls.length === 0) { emit(hooks,'crawler:skip'); return {}; }
			const crawled:any[] = [];
				try {
				const id = tools.findIndex((t:any)=> t?.name === 'tavily_extract');
				const pdfId = tools.findIndex((t:any)=> t?.name === 'pdf_extract');
				const pdfAiId = tools.findIndex((t:any)=> t?.name === 'pdf_ai');
				if (id >= 0) {
					const tool:any = tools[id];
					const resStr = await tool.invoke({ urls: urls.slice(0,20), format: 'text', extractDepth: 'basic' });
						let parsed:any = {}; try { parsed = JSON.parse(String(resStr||'{}')); } catch {}
					const list = Array.isArray(parsed?.results) ? parsed.results : [];
					for (const it of list) {
						let body = it?.raw_content || it?.content || '';
						const url = String(it?.url || '');
						let title = String(it?.title || it?.url || '');
						// PDF 解析：先本地，再AI摘要
						if ((/\.pdf($|\?)/i.test(url))) {
							try {
								if ((!body || body.length < 32) && pdfId >= 0) {
									const pdfTool:any = tools[pdfId];
									const out = await pdfTool.invoke({ url, timeoutSec: 45 });
									let j:any = {}; try { j = JSON.parse(String(out||'{}')); } catch {}
									if (j?.text) body = String(j.text);
								}
								if ((!body || body.length < 200) && pdfAiId >= 0) {
									const ai:any = tools[pdfAiId];
									const aiStr = await ai.invoke({ url, timeoutSec: 50 });
									let aj:any={}; try{ aj=JSON.parse(String(aiStr||'{}')); }catch{}
									if (aj?.markdown) body = String(aj.markdown);
									if (aj?.markdown && !title) title = 'PDF 摘要';
								}
							} catch {}
						}
						if (body) crawled.push({ url, title, content: String(body) });
					}
				} else {
					emit(hooks,'crawler:done',{ count:0, length:0, urls: urls.length, fetched: 0, selected: 0, dropped: 0 });
					return {};
					}
				} catch {}
			if (crawled.length === 0) return {};
			// 排序與篩選高價值來源
			const nowYear = (()=>{ try { return Number(String(s?.now?.iso||'').slice(0,4)) || new Date().getFullYear(); } catch { return new Date().getFullYear(); } })();
			const trusted = ['sec.gov','hkexnews.hk','reuters.com','bloomberg.com','ft.com','wsj.com','economist.com','nytimes.com','apnews.com','yahoo.com','investing.com','microsoft.com','google.com'];
			const score = (it:any) => {
				try {
					const u = new URL(it.url); const host = u.hostname.toLowerCase();
					let s = 0;
					if (trusted.some(d=> host.endsWith(d))) s += 5;
					if (/[.](gov|edu)$/i.test(host) || host.includes('.gov')) s += 4;
					const len = (it.content||'').length; if (len > 800) s += 2; if (len > 1600) s += 2;
					const hasNum = /(\d{2,}|%)/.test(it.content||''); if (hasNum) s += 1;
					const yrMatch = (it.content||'').match(/20\d{2}/g) || []; const recent = yrMatch.some(y=> { const yy = Number(y); return yy >= nowYear-1; }); if (recent) s += 2;
					return s;
				} catch { return 0; }
			};
			const seenHost = new Set<string>();
			const ranked = crawled
				.map((it)=> ({...it, __score: score(it), __host: (()=>{ try { return new URL(it.url).hostname.toLowerCase(); } catch { return it.url; } })() }))
				.sort((a,b)=> b.__score - a.__score)
				.filter((it)=>{ if (seenHost.has(it.__host)) return false; seenHost.add(it.__host); return true; })
				.slice(0,3);
			const llm = createRoleLLM('crawler');
			const prompt = ChatPromptTemplate.fromMessages([
				['system', '你是網頁信息整理Agent，將多個抓取到的文章正文彙整為要點摘要（最多10條），附上來源標題與鏈接；優先採用權威來源（監管/交易所/政府/主流財經），避免低質站點；不得臆造。'],
				['human', escapeCurlyBraces(`用戶問題：${input.prompt}`)],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`抓取內容JSON（已按價值排序、去重）：${JSON.stringify(ranked).slice(0,12000)}`)]
			]);
			const res:any = await llm.invoke(await prompt.formatMessages({}));
			const out = String(res?.content || '');
			const stats = { urls: urls.length, fetched: crawled.length, selected: ranked.length, dropped: Math.max(0, crawled.length - ranked.length) };
			emit(hooks, 'crawler:done', { count: ranked.length, length: out.length, ...stats });
			const summary = await summarizeForSupervisor(createRoleLLM, out);
			const updated = [ ...(s.flowSummaries||[]), { agent: 'Crawler Agent', task: '外部頁面彙整', summary, raw: out } ];
			return { flowSummaries: updated, crawlerStats: stats };
		})
		.addNode('companyResearchNode', async (s:any) => {
			emit(hooks, 'company:start');
			emit(hooks, 'log', { data: { message: 'companyResearch: Tavily research in progress' } });
			const symbol = String(s?.symbol || '').trim();
			if (!symbol) { emit(hooks,'company:skip'); return {}; }
			// 若用戶意圖不在公司/行業層面，直接跳過公司研究，避免無關擴展
			if (s?.intentFocus && !['company','industry','comparison'].includes(String(s.intentFocus))) {
				emit(hooks,'company:skip');
				return {};
			}
			try {
				const cr = await runCompanyResearchAgent({ symbol, market: /\.HK$/i.test(symbol)?'hk':'us', prompt: (s?.refinedPrompt)|| input.prompt, searchMaxResults: 8, extractTopK: 6, timeRange: 'month', range: s?.range || '1y', interval: s?.interval || '1d', timeoutSec: 60 });
				const md = String(cr?.markdown || '');
				const srcCount = Array.isArray(cr?.sources) ? cr.sources.length : 0;
				emit(hooks, 'company:done', { len: md.length, sources: srcCount });
				emit(hooks, 'log', { data: { message: `companyResearch: tavily sources=${srcCount}` } });
				const summary = await summarizeForSupervisor(createRoleLLM, md.slice(0, 2000));
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Company Research Agent', task: '公司研究', summary } ];
				return { flowSummaries: updated, companyMd: md };
			} catch (e) {
				emit(hooks, 'company:error', { error: String(e) });
				return {};
			}
		})
		.addNode('peerDiscoveryNode', async (s:any) => {
			emit(hooks, 'log', { data: { message: 'peerDiscovery: extracting peer symbols from prompt/research/companyMd' } });
			const base = String(s?.symbol||'').toUpperCase();
			const fromPrompt = extractSymbolsFromPrompt(String((s?.refinedPrompt)|| input.prompt || ''));
			const fromResearch = extractSymbolsFromText(String(s?.research||''));
			const fromCompany = extractSymbolsFromText(String(s?.companyMd||''));
			let peers = Array.from(new Set([base, ...fromPrompt, ...fromResearch, ...fromCompany].filter(Boolean)));
			peers = peers.filter((p)=> p !== base).slice(0, 5);
			emit(hooks, 'log', { data: { message: `peerDiscovery: found=${peers.join(',')}` } });
			return { peerSymbols: peers };
		})
		.addNode('externalFundamentalsNode', async (s:any) => {
			emit(hooks, 'data:external:start');
			const symbol = String(s?.symbol || '').trim();
			if (!symbol) { emit(hooks,'data:external:skip'); return {}; }
			try {
				const base = 'http://47.237.162.225:8000/fundamentals/v11';
				const isHK = /\.HK$/i.test(symbol);
				const qs = new URLSearchParams();
				qs.set('symbols', symbol);
				qs.set('modules','price,assetProfile,getCeo,quoteDetail,morningstarFinancials,quoteTrailingReturns');
				qs.set('modulesFields',' totalRevenue,psRatio,inventories,ytdChangePercent');
				qs.set('quoteTypesFilter','equity');
				qs.set('formatted','true');
				qs.set('currency', isHK ? 'HKD' : 'USD');
				if (isHK) { qs.set('lang','zh-Hant-HK'); qs.set('region','HK'); }
				const url = `${base}?${qs.toString()}`;
				let j:any = null; let lastErr:any=null; let attempt=0; const headers:any={ accept: 'application/json' };
				while (attempt < 3 && !j) {
					try { j = await (async()=>{ const r = await fetch(url, { headers } as any); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); })(); }
					catch(e){ lastErr=e; attempt++; if (attempt<3) await new Promise(res=> setTimeout(res, 500*attempt)); }
				}
				if (!j) throw lastErr || new Error('external fundamentals failed');
				emit(hooks, 'data:external:done', { ok: true, hasQuote: !!j?.quoteSummary, modules: 'price,assetProfile,getCeo,quoteDetail,morningstarFinancials,quoteTrailingReturns' });
				const summary = await summarizeForSupervisor(createRoleLLM, JSON.stringify(j).slice(0, 2000));
				const updated = [ ...(s.flowSummaries||[]), { agent: 'External Fundamentals Agent', task: '外部基本面拉取', summary } ];
				return { extFundamentals: j, flowSummaries: updated };
			} catch (e) {
				emit(hooks, 'data:external:error', { error: String(e) });
				return {};
			}
		})
		.addNode('externalFundamentalsPeersNode', async (s:any) => {
			emit(hooks, 'data:external:peers:start');
			const baseSym = String(s?.symbol||'').trim();
			const peers: string[] = Array.isArray(s?.peerSymbols)? s.peerSymbols : [];
			const symbols = [baseSym, ...peers].filter(Boolean).slice(0, 6);
			if (!symbols.length) { emit(hooks,'data:external:peers:skip'); return {}; }
			try {
				const base = 'http://47.237.162.225:8000/fundamentals/v11';
				const allHK = symbols.every((x)=> /\.HK$/i.test(String(x)));
				const qs = new URLSearchParams();
				qs.set('symbols', symbols.join(','));
				qs.set('modules','price,assetProfile,morningstarFinancials,quoteTrailingReturns');
				qs.set('modulesFields',' totalRevenue,psRatio,inventories,ytdChangePercent');
				qs.set('quoteTypesFilter','equity');
				qs.set('formatted','true');
				qs.set('currency', allHK ? 'HKD' : 'USD');
				if (allHK) { qs.set('lang','zh-Hant-HK'); qs.set('region','HK'); }
				const url = `${base}?${qs.toString()}`;
				let j:any = null; let lastErr:any=null; let attempt=0; const headers:any={ accept: 'application/json' };
				while (attempt < 3 && !j) {
					try { j = await (async()=>{ const r = await fetch(url, { headers } as any); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); })(); }
					catch(e){ lastErr=e; attempt++; if (attempt<3) await new Promise(res=> setTimeout(res, 500*attempt)); }
				}
				if (!j) throw lastErr || new Error('external fundamentals peers failed');
				emit(hooks, 'data:external:peers:done', { ok: true, count: symbols.length });
				return { extFundamentalsPeers: j };
			} catch (e) {
				emit(hooks, 'data:external:peers:error', { error: String(e) });
				return {};
			}
		})
		.addNode('timeseriesFundamentalsNode', async (s:any) => {
			emit(hooks, 'data:ts:start');
			try {
				const tool:any = tools.find((t:any)=> t?.name === 'fundamentals_timeseries');
				if (!tool) { emit(hooks,'data:ts:skip'); return {}; }
				const sym = String(s?.symbol||'');
				const isHK = /\.HK$/i.test(sym);
				const resStr = await tool.invoke({ symbol: sym, lang: 'zh-Hant-HK', region: isHK?'HK':'US', market: isHK?'hk':'us', merge: false, padTimeSeries: true, timeoutSec: 12 });
				let j:any = {}; try { j = JSON.parse(String(resStr||'{}')); } catch {}
				emit(hooks,'data:ts:done',{ ok: !!j?.timeseries, series: Array.isArray(j?.timeseries?.result)? j.timeseries.result.length : 0 });
				return { tsFundamentals: j };
			} catch (e) { emit(hooks,'data:ts:error',{ error: String(e) }); return {}; }
		})
		.addNode('analyticsAgentNode', async (s: any) => {
			emit(hooks, 'analytics:start');
			const llm = createRoleLLM('analytics');
			// 非公司/對比場景時，跳過收益對比，避免無關分析
			if (s?.intentFocus && !['comparison','company','industry'].includes(String(s.intentFocus))) {
				return {};
			}
			try {
				const cmp = new EtfCompareTool();
				const sym = String(s.symbol || '').toUpperCase();
				const pSyms = extractSymbolsFromPrompt(String(input.prompt || ''));
				const rSyms = extractSymbolsFromText(String(s?.research || ''));
				const peers: string[] = Array.from(new Set([sym, ...(Array.isArray(s?.peerSymbols)? s.peerSymbols: []), ...pSyms, ...rSyms].filter(Boolean)));
				const raw = await cmp.invoke({ symbols: peers, begin: undefined, end: undefined });
				let compare:any = {}; try { compare = JSON.parse(String(raw||'{}')); } catch {}
				// 若對比資料不足或同業過少，動態使用 tavily_* 工具補充上下文
				let searchContext = '';
				const compareEmpty = !compare || Object.keys(compare||{}).length === 0;
				if (compareEmpty || peers.length < 2) {
					try {
						const promptSearch = ChatPromptTemplate.fromMessages([
							['system','你是收益比較的檢索補充Agent，使用 tavily_search/tavily_extract/tavily_crawl 收集近一年同業或指數的收益、波動、回撤等摘要，附標題+URL，不得臆造。只輸出精簡Markdown要點（≤3000字）。'],
							['human', escapeCurlyBraces(`標的：${sym}；提示關鍵詞：${(s?.keywords||[]).join(',')}`)],
							['human', escapeCurlyBraces(`若能識別同業，請一併納入；若無，使用主要指數或ETF作為基準對照。`)]
						]);
						const agent = await createOpenAIToolsAgent({ llm, tools, prompt: promptSearch });
						const exec = new AgentExecutor({ agent, tools, maxIterations: 8 });
						const r2:any = await exec.invoke({ input: '開始檢索並輸出要點與來源。' });
						searchContext = String(r2?.output || '');
						emit(hooks,'analytics:log',{ enriched:true, len: searchContext.length });
					} catch (e) { emit(hooks,'analytics:log',{ enriched:false, error: String(e) }); }
				}
				const prompt = ChatPromptTemplate.fromMessages([
					['system','你是收益分析Agent，根據對比數據（收益/回撤/Sharpe）提出替代建議；建議需給出數據依據。不得憑空舉例或造表；若 compare JSON 僅含單一標的，僅對其進行分析，不要生成示例項目。'],
					['human', escapeCurlyBraces(`上游摘要：${JSON.stringify(lightSummaries(s.flowSummaries || []))}`)],
					['human', escapeCurlyBraces(`精煉需求：${(s?.refinedPrompt)|| input.prompt}`)],
					['human', escapeCurlyBraces(`用戶畫像：${JSON.stringify(s?.needProfile||{})}`)],
					['human', escapeCurlyBraces(`方向/標的：${JSON.stringify({ direction: s?.reportDirection||'', symbols: s?.primarySymbols||[] })}`)],
					['human', escapeCurlyBraces(`指令：${String((s?.agentInstructions?.ANALYTICS)|| s?.supervisor?.instructions || '')}`)],
					['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
					['human', escapeCurlyBraces(`用戶問題：${(s?.refinedPrompt)|| input.prompt}\n標的組合：${peers.join(', ') || (s.symbol || '-') }\n對比JSON：${JSON.stringify(compare).slice(0,4000)}\n外部檢索補充（如有）：\n${searchContext.slice(0,2000)}`)]
				]);
				const msg = await prompt.formatMessages({});
				const res: any = await llm.invoke(msg);
				const out = String(res?.content || '');
				emit(hooks, 'analytics:done', { length: out.length });
				const summary = await summarizeForSupervisor(createRoleLLM, out);
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Analytics Agent', task: '收益比較', summary, raw: out } ];
				let handoffTo = s?.handoffTo; let supervisor:any = s?.supervisor;
				if (s?.noSupervisor) {
					const dec = await decideNext(createRoleLLM, input.prompt, { ...s, compare, flowSummaries: updated }, 'analytics');
					handoffTo = dec.next; supervisor = { next: dec.next, instructions: dec.instructions, reasoning: dec.reasoning };
					emit(hooks, 'handoff', { from: 'analytics', next: handoffTo });
				}
				const __out:any = { compare, flowSummaries: updated };
				if (s?.noSupervisor) { __out.handoffTo = handoffTo; __out.supervisor = supervisor; }
				return __out;
			} catch (e) {
				const err = `錯誤：${e}`;
				const summary = await summarizeForSupervisor(createRoleLLM, err);
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Analytics Agent', task: '收益比較', summary, raw: err } ];
				let handoffTo = s?.handoffTo; let supervisor:any = s?.supervisor;
				if (s?.noSupervisor) {
					const dec = await decideNext(createRoleLLM, input.prompt, { ...s, flowSummaries: updated }, 'analytics');
					handoffTo = dec.next; supervisor = { next: dec.next, instructions: dec.instructions, reasoning: dec.reasoning };
					emit(hooks, 'handoff', { from: 'analytics', next: handoffTo });
				}
				const __out2:any = { flowSummaries: updated };
				if (s?.noSupervisor) { __out2.handoffTo = handoffTo; __out2.supervisor = supervisor; }
				return __out2;
			}
		})
		.addNode('riskAgentNode', async (s:any) => {
			emit(hooks, 'risk:start');
			const llm = createRoleLLM('risk');
			// 若用戶意圖不在公司/行業層面，直接跳過風險評估，避免無關分析
			if (s?.intentFocus && !['company','industry'].includes(String(s.intentFocus))) {
				return {};
			}
			const prompt = ChatPromptTemplate.fromMessages([
				['system','你是風險分析Agent，根據 quant/comparison 指標評估風險（波動、回撤、相關性、流動性），給出是否適合中等風險投資者。'],
				['human', escapeCurlyBraces(`上游摘要：${JSON.stringify(lightSummaries(s.flowSummaries || []))}`)],
				['human', escapeCurlyBraces(`精煉需求：${(s?.refinedPrompt)|| input.prompt}`)],
				['human', escapeCurlyBraces(`用戶畫像：${JSON.stringify(s?.needProfile||{})}`)],
				['human', escapeCurlyBraces(`方向/標的：${JSON.stringify({ direction: s?.reportDirection||'', symbols: s?.primarySymbols||[] })}`)],
				['human', escapeCurlyBraces(`指令：${String((s?.agentInstructions?.RISK)|| s?.supervisor?.instructions || '')}`)],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`標的：${s.symbol}\n量化指標：${JSON.stringify(s.quant||{})}\n對比：${JSON.stringify(s.compare||{})}`)]
			]);
			// 若量化/對比為空，動態使用 tavily_* 檢索近一年風險與監管事件補充上下文
			let riskSearch = '';
			try {
				const needEnrich = !(s?.quant && Object.keys(s.quant||{}).length) || !(s?.compare && Object.keys(s.compare||{}).length);
				if (needEnrich) {
					const pr = ChatPromptTemplate.fromMessages([
						['system','你是風險檢索補充Agent，使用 tavily_search/tavily_extract/tavily_crawl 收集標的近一年主要風險事件、監管動態、重大公告與市場波動來源，輸出要點與來源（標題+URL），不得臆造。只輸出精簡Markdown（≤3000字）。'],
						['human', escapeCurlyBraces(`標的：${String(s.symbol||'')}`)],
						['human', escapeCurlyBraces('優先：監管/交易所/公司IR/主流財經來源')] 
					]);
					const a = await createOpenAIToolsAgent({ llm, tools, prompt: pr });
					const ex = new AgentExecutor({ agent: a, tools, maxIterations: 8 });
					const r:any = await ex.invoke({ input: '開始檢索並輸出要點與來源。' });
					riskSearch = String(r?.output||'');
					emit(hooks,'risk:log',{ enriched:true, len: riskSearch.length });
				}
			} catch (e) { emit(hooks,'risk:log',{ enriched:false, error: String(e) }); }
			const res:any = await llm.invoke(await prompt.formatMessages({}));
			const out = String(res?.content || '');
			const outFinal = riskSearch ? (out + `\n\n---\n\n### 外部風險檢索補充\n\n${riskSearch}`) : out;
			emit(hooks, 'risk:done', { length: out.length });
			const summary = await summarizeForSupervisor(createRoleLLM, outFinal);
			const updated = [ ...(s.flowSummaries||[]), { agent: 'Risk Agent', task: '風險評估', summary, raw: outFinal } ];
			let handoffTo = s?.handoffTo; let supervisor:any = s?.supervisor;
			if (s?.noSupervisor) {
				const dec = await decideNext(createRoleLLM, input.prompt, { ...s, flowSummaries: updated }, 'risk');
				handoffTo = dec.next; supervisor = { next: dec.next, instructions: dec.instructions, reasoning: dec.reasoning };
				emit(hooks, 'handoff', { from: 'risk', next: handoffTo });
			}
			const __out3:any = { flowSummaries: updated };
			if (s?.noSupervisor) { __out3.handoffTo = handoffTo; __out3.supervisor = supervisor; }
			return __out3;
		})
		.addNode('riskChallengesNode', async (s:any) => {
			emit(hooks, 'risk:start');
			emit(hooks, 'log', { data: { message: 'riskChallenges: Tavily research in progress' } });
			const symbol = String(s?.symbol || '').trim();
			if (!symbol) { return {}; }
			try {
				const plan = s?.searchPlan || await buildDynamicSearchPlan(s);
				const out = await runRiskChallengesAgent({ symbol, market: /\.HK$/i.test(symbol)?'hk':'us', timeRange: 'year', searchMaxResults: 10, extractTopK: 8, timeoutSec: 60, prompt: (s?.refinedPrompt)|| input.prompt, searchPlan: plan });
				const md = String(out?.markdown || '');
				emit(hooks, 'log', { data: { message: `riskChallenges: tavily sources=${Array.isArray(out?.sources)? out.sources.length : 0}` } });
				const summary = await summarizeForSupervisor(createRoleLLM, md.slice(0, 2000));
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Risk Challenges Agent', task: '風險深挖', summary } ];
				return { flowSummaries: updated, riskDeepDive: md, searchPlan: plan };
			} catch (e) {
				emit(hooks, 'risk:error', { error: String(e) });
				return {};
			}
		})
		.addNode('analystInsightsNode', async (s:any) => {
			emit(hooks, 'analytics:start');
			emit(hooks, 'log', { data: { message: 'analystInsights: Tavily research in progress' } });
			const symbol = String(s?.symbol || '').trim();
			if (!symbol) { return {}; }
			try {
				const plan = s?.searchPlan || await buildDynamicSearchPlan(s);
				const out = await runAnalystInsightsAgent({ symbol, timeRange: 'year', maxResults: 12, extractTopK: 8, timeoutSec: 60, prompt: (s?.refinedPrompt)|| input.prompt, searchPlan: plan });
				const md = String(out?.markdown || '');
				emit(hooks, 'log', { data: { message: `analystInsights: tavily sources=${Array.isArray(out?.sources)? out.sources.length : 0}` } });
				const summary = await summarizeForSupervisor(createRoleLLM, md.slice(0, 2000));
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Analyst Insights Agent', task: '分析師觀點', summary } ];
				return { flowSummaries: updated, analystInsights: md, searchPlan: plan };
			} catch (e) {
				emit(hooks, 'analytics:error', { error: String(e) });
				return {};
			}
		})
		.addNode('dataNode', async (s: any) => { emit(hooks, 'data:start');
			if (!s?.symbol) {
				emit(hooks, 'data:done', { hasOverview: false, hasAnalysis: false, hasTimeseries: false, hasPrices: false, skipped: true });
				return { data: {} };
			}
			const isHK = /\.HK$/i.test(String(s.symbol||''));
			if (isHK) {
				const base = 'http://localhost:3000';
				const p = new URLSearchParams({ symbol: s.symbol, lang: s.lang || 'zh-Hant-HK', region: 'HK' });
				const ovQs = new URLSearchParams(p); ovQs.set('modules','price,summaryProfile,assetProfile'); ovQs.set('market','hk');
				const anQs = new URLSearchParams(p); anQs.set('market','hk'); anQs.set('modules','upgradeDowngradeHistory,earningsHistory,earningsTrend,industryTrend,indexTrend,sectorTrend');
				const tsQs = new URLSearchParams(); tsQs.set('symbol', s.symbol); tsQs.set('market','hk'); tsQs.set('types','quarterlyMarketCap,trailingMarketCap'); tsQs.set('start','2023-01-01');
				const pxQs = new URLSearchParams({ symbol: s.symbol, market: 'hk', interval: s.interval || '1d', range: s.range || '1y' });
				const [ov, an, ts, prices] = await Promise.all([
					fetchJson(`${base}/api/innox/hk/overview?${ovQs.toString()}`),
					fetchJson(`${base}/api/innox/hk/analysis?${anQs.toString()}`),
					fetchJson(`${base}/api/innox/hk/financials/timeseries?${tsQs.toString()}`),
					fetchJson(`${base}/api/innox/hk/prices?${pxQs.toString()}`),
				]);
				emit(hooks, 'data:done', { hasOverview: !!ov?.data, hasAnalysis: !!an?.data, hasTimeseries: !!ts?.data, hasPrices: !!prices?.data, market: 'hk' });
				return { data: { ov: ov?.data, an: an?.data, ts: ts?.data, prices: prices?.data } };
			}
			// 非港股：用 extFundamentals 拼裝基本資料，並嘗試回退獲取時序與價格
			try {
				const q = (s?.extFundamentals?.quoteSummary || s?.extFundamentals?.data || s?.extFundamentals || {});
				const res = Array.isArray(q?.result) ? q.result[0] : (Array.isArray(q?.data?.result)? q.data.result[0] : null);
				const ov = { data: { price: res?.price, assetProfile: res?.assetProfile } } as any;
				const an = { data: { quoteDetail: res?.quoteDetail, quoteTrailingReturns: res?.quoteTrailingReturns, morningstarFinancials: res?.morningstarFinancials } } as any;
				let ts:any = { data: {} };
				let pricesArr:any[] = [];
				try {
					const tsTool:any = tools.find((t:any)=> t?.name === 'fundamentals_timeseries');
					if (tsTool) {
						const resStr = await tsTool.invoke({ symbol: s.symbol, lang: 'zh-Hant-HK', region: 'US', market: 'us', merge: false, padTimeSeries: true, timeoutSec: 12 });
						let j:any = {}; try { j = JSON.parse(String(resStr||'{}')); } catch {}
						ts = j;
						try {
							const r = Array.isArray(j?.timeseries?.result) ? j.timeseries.result[0] : null;
							const tsArr:number[] = Array.isArray(r?.timestamp) ? r.timestamp : [];
							let closes:number[] = [];
							try { closes = (Array.isArray(r?.indicators?.quote) && r.indicators.quote[0]?.close) ? r.indicators.quote[0].close : []; } catch {}
							for (let i=0;i<Math.min(tsArr.length, closes.length);i++) {
								const t = Number(tsArr[i]); const c = Number(closes[i]);
								if (Number.isFinite(t) && Number.isFinite(c)) {
									const ms = t>1e12 ? t : t*1000;
									pricesArr.push({ date: new Date(ms).toISOString().slice(0,10), close: c });
								}
							}
						} catch {}
					}
				} catch {}
				const hasTs = !!ts?.timeseries;
				const hasPrices = pricesArr.length > 0;
				emit(hooks, 'data:done', { hasOverview: !!ov?.data, hasAnalysis: !!an?.data, hasTimeseries: hasTs, hasPrices: hasPrices, market: 'us' });
				return { data: { ov: ov?.data, an: an?.data, ts: ts?.data || ts, prices: pricesArr } };
			} catch {
				emit(hooks, 'data:done', { market: 'us', fallback: true });
				return { data: {} };
			}
		})
		.addNode('quantNode', async (s: any) => { emit(hooks, 'quant:start');
			const prices = Array.isArray(s?.data?.prices?.data) ? s.data.prices.data : s?.data?.prices;
			let pts = Array.isArray(prices) ? prices.map((r: any) => ({ t: new Date(r.date).getTime(), c: Number(r.close) })).filter((p: any) => isFinite(p.t) && isFinite(p.c)).sort((a: any,b: any)=>a.t-b.t) : [];
			// 回退：若無價格資料，嘗試從 tsFundamentals 構建
			if (!pts.length) {
				try {
					const ts = s?.tsFundamentals;
					const r = Array.isArray(ts?.timeseries?.result) ? ts.timeseries.result[0] : null;
					const tsArr:number[] = Array.isArray(r?.timestamp) ? r.timestamp : [];
					let closes:number[] = [];
					try { closes = (Array.isArray(r?.indicators?.quote) && r.indicators.quote[0]?.close) ? r.indicators.quote[0].close : []; } catch {}
					const alt:any[] = [];
					for (let i=0;i<Math.min(tsArr.length, closes.length);i++) {
						const t = Number(tsArr[i]); const c = Number(closes[i]);
						if (Number.isFinite(t) && Number.isFinite(c)) alt.push({ t: (t>1e12? t : t*1000), c });
					}
					if (alt.length) pts = alt.sort((a:any,b:any)=>a.t-b.t);
				} catch {}
			}
			let quant:any = {};
			if (pts.length > 1) { 
				const start = pts[0].c; const end = pts[pts.length-1].c; const ret = (end-start)/Math.max(1,start);
				quant.periodReturn = ret; quant.startPrice = start; quant.endPrice = end; quant.priceChange = end - start; quant.percentChange = ret * 100;
				let sum = 0, sum2 = 0, returns = [] as number[];
				for (let i = 1; i < pts.length; i++) { const r = (pts[i].c - pts[i-1].c) / pts[i-1].c; returns.push(r); sum += r; sum2 += r*r; }
				const n = returns.length; const mean = sum / n; const variance = sum2/n - mean*mean; quant.volatility = Math.sqrt(Math.max(0, variance));
				if (pts.length >= 20) { const sma20 = pts.slice(-20).reduce((a, p) => a + p.c, 0) / 20; quant.sma20 = sma20; quant.priceToSMA20 = end / sma20 - 1; }
			}
			emit(hooks, 'quant:done', { metrics: Object.keys(quant) });
			let handoffTo = s?.handoffTo; let supervisor:any = s?.supervisor;
			if (s?.noSupervisor) {
				const dec = await decideNext(createRoleLLM, input.prompt, { ...s, quant }, 'quant');
				handoffTo = dec.next; supervisor = { next: dec.next, instructions: dec.instructions, reasoning: dec.reasoning };
				emit(hooks, 'handoff', { from: 'quant', next: handoffTo });
			}
			return { quant, handoffTo, supervisor };
		})
		.addNode('expansionAgentNode', async (s:any) => {
			emit(hooks, 'expand:start');
			const llm = createRoleLLM('expansion');
			const plan = s?.searchPlan || await buildDynamicSearchPlan(s);
			const prompt = ChatPromptTemplate.fromMessages([
				['system', escapeCurlyBraces('你是擴展與驗證Agent。任務：對用戶問題做全面擴展、補全缺失信息與圖表素材，並交叉驗證事實。規則：\n1) 必須優先使用 tavily_search/tavily_extract/tavily_crawl/tavily_map 與 pdf_extract；必要時可再次比較分析。\n2) 如為港股，優先調用 fundamentals_v11 載入公司基本面並與網頁來源交叉驗證；\n3) 只引用可信來源（監管/交易所/主流媒體/公司IR/晨星等），附標題+URL；\n4) 對擬用引用先用 url_check 校驗可達，死鏈剔除或替換。\n5) 整理為要點清單與可視化建議，避免臆造。')],
				['human', escapeCurlyBraces(`精煉需求：${(s?.refinedPrompt)|| input.prompt}`)],
				['human', escapeCurlyBraces(`用戶畫像：${JSON.stringify(s?.needProfile||{})}`)],
				['human', escapeCurlyBraces(`已有research摘要：${JSON.stringify(lightSummaries((s.flowSummaries||[]).slice(-10)))}`)],
				['human', escapeCurlyBraces(`外部基本面：${JSON.stringify((s?.extFundamentals||{})).slice(0, 3000)}`)],
				['human', escapeCurlyBraces(`搜索計劃JSON：${JSON.stringify(plan).slice(0, 3000)}`)],
				['placeholder', '{agent_scratchpad}']
			]);
			try {
				const agent = await createOpenAIToolsAgent({ llm, tools, prompt });
				const executor = new AgentExecutor({ agent, tools, maxIterations: 10 });
				const result = await executor.invoke({ input: '請擴展並驗證，輸出Markdown（含來源清單）。' });
				const out = String((result as any)?.output || '');
				emit(hooks, 'expand:done', { length: out.length });
				const summary = await summarizeForSupervisor(createRoleLLM, out.slice(0, 2000));
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Expansion Agent', task: '擴展與驗證', summary } ];
				return { expansionMd: out, flowSummaries: updated, searchPlan: plan };
			} catch (e) {
				emit(hooks, 'expand:error', { error: String(e) });
				return {};
			}
		})
		.addNode('valuationAgentNode', async (s:any) => {
			emit(hooks, 'valuation:start');
			const llm = createRoleLLM('valuation');
			try {
				const sym = String(s.symbol || '').toUpperCase();
				const years = 5; const mkt = /\.HK$/i.test(sym)? 'hk' : 'us';
				const toArr = (v:number)=> new Array(years).fill(v).map(x=> Number(x.toFixed(6)));
				const d:any = await fetchDCFModel({
					symbol: sym, market: mkt as any, freq: 'annual' as any, years,
					ebitdaMarginSchedule: toArr(0.2), daToRevenueSchedule: toArr(0.04),
					capexToRevenueSchedule: toArr(0.05), nwcToRevenueSchedule: toArr(0.02),
					taxMode: 'effective' as any, terminalMethod: 'perpetuity' as any, terminalGrowth: 0.02
				});
				const prompt = ChatPromptTemplate.fromMessages([
					['system','你是估值Agent，根據 DCF/倍數資料總結估值結論：當前估值位置、關鍵假設（增長/利率/邊際）、敏感性（±10% 影響）、與同業對比（如有）。輸出要點、避免臆造。'],
					['human', escapeCurlyBraces(`精煉需求：${(s?.refinedPrompt)|| input.prompt}`)],
					['human', escapeCurlyBraces(`用戶畫像：${JSON.stringify(s?.needProfile||{})}`)],
					['human', escapeCurlyBraces(`標的：${s.symbol}`)],
					['human', escapeCurlyBraces(`DCF/Valuation JSON（節選）：${JSON.stringify(d).slice(0, 6000)}`)]
				]);
				const res:any = await llm.invoke(await prompt.formatMessages({}));
				const out = String(res?.content || '');
				emit(hooks, 'valuation:done', { length: out.length });
				const summary = await summarizeForSupervisor(createRoleLLM, out);
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Valuation Agent', task: '估值要點', summary, raw: out } ];
				return { flowSummaries: updated, valuation: out, valuationData: d };
			} catch (e) {
				emit(hooks, 'valuation:error', { error: String(e) });
				return {};
			}
		})
		.addNode('mergeNode', async (s:any) => {
			emit(hooks, 'merge:start');
			// 在並行分支後的彙合點，不做額外生成，只返回當前累積的 flowSummaries 作為保險
			return { flowSummaries: s.flowSummaries || [] };
		})
		.addNode('finalAnswerNode', async (s: any) => {
			emit(hooks, 'writer:start');
			const llm = createRoleLLM('writer');
			const prompt = ChatPromptTemplate.fromMessages([
				['system', String(writerCfg?.profile?.description || '你是專業的投資顧問，請以Markdown生成面向投資者的完整報告，保留數據與引用，語言清晰可讀。要求：內容詳盡、可落地；最終正文至少約12頁A4等效（≥9000字或相當token），不足則擴寫關鍵章節。務必給出清晰結構與引用（標題+URL），避免臆造。嚴禁假設或主觀推斷；避免使用「可能/預計/有望/或將/大概率/猜測」等措辭，無來源時標註「未知」。')],
				['human', escapeCurlyBraces(`用戶問題：${(s?.refinedPrompt)|| input.prompt}`)],
				['human', escapeCurlyBraces(`用戶畫像（needProfile）：${JSON.stringify(s?.needProfile||{})}`)],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`子任務摘要：${JSON.stringify(lightSummaries(s.flowSummaries || []))}`)],
				['human', escapeCurlyBraces(`量化：${JSON.stringify(s.quant || {})}`)],
				['human', escapeCurlyBraces(`對比：${JSON.stringify(s.compare || {})}`)],
				['human', escapeCurlyBraces(`引用清單（已校驗可達性）：${JSON.stringify((s?.citations||[])).slice(0, 6000)}`)],
				['human', escapeCurlyBraces(`（可選）證據清單與時間線：\n${String(s?.evidenceMd||'').slice(0, 6000)}`)],
				['human', escapeCurlyBraces(`（可選）SWOT/五力/PESTEL：\n${String(s?.frameworksMd||'').slice(0, 6000)}`)],
				['human', escapeCurlyBraces('請嚴格緊扣用戶問題本身，不得擅自加入未在問題中出現的主題詞（例如 AI、元宇宙 等）。根據問題語義，覆蓋：背景與政策/宏觀要素、相關行業與受益/受損邏輯、代表性公司與依據、風險與監管、結論與可操作要點。需要時才生成表格/圖表並給出可追溯數據；無依據則省略，不輸出佔位符。')],
				['human', escapeCurlyBraces('「參考與來源」章節規則：僅可使用 citations 陣列中的項目生成（標題+URL）；嚴禁出現「未知」或無標題字眼；若缺標題，以域名 + 路徑概述作為標題（例：hkexnews.hk｜公告）；至少列出 20 條，如不足則全部列出現有來源；正文腳注請使用 [n] 形式對應。')],
				['human', escapeCurlyBraces('建議章節（按實際問題裁剪）：\n# 標題（忠實改寫用戶問題）\n## 問題重述與範圍界定（假設/約束/口徑）\n## 宏觀與政策（總量、利率、匯率、監管）\n## 行業景氣與競爭（規模/增速/份額、五力、關鍵變量）\n## 商業模式與驅動（產品/客群/區隔/區域、單位經濟）\n## 財務與經營（收入/毛利/費用/ROE/現金流橋接）\n## 估值與敏感性（DCF/倍數、假設與對標）\n## 風險與催化（可觀測指標與時間點）\n## 結論與建議（場景與風險對沖）\n## 參考與來源（標題+URL，≥20；正文腳注 [n]）')]
			]);
			try {
				const r:any = await llm.invoke(await prompt.formatMessages({}));
				const draft = String(r?.content || '');
				emit(hooks, 'writer:done', { draftLength: draft.length });
				return { draft, finalAnswer: draft };
			} catch (e) {
				emit(hooks, 'writer:done', { draftLength: 0, error: String(e) });
				return { draft: '', finalAnswer: '' };
			}
		})
		.addNode('reviewerNode', async (s: any) => { 
			emit(hooks, 'review:start');
			const llm = createRoleLLM('reviewer');
			const reviewPrompt = ChatPromptTemplate.fromMessages([
				['system', String(reviewerCfg?.profile?.description || '你是嚴格的財務報告審核專家，給出風險點與信心分(0-100)。')],
				['human', escapeCurlyBraces(`請審核以下回答並給出信心分與需改進之處：\n${s.draft}`)],
				['human', escapeCurlyBraces(`請特別檢查是否滿足用戶畫像(needProfile)中的痛點/目標/約束：${JSON.stringify(s?.needProfile||{})}`)]
			]);
			const response = await llm.invoke(await reviewPrompt.formatMessages({}));
			const reviewNotes = String(response?.content || '');
			emit(hooks, 'review:done', { notesLength: reviewNotes.length });
			return { review: { notes: reviewNotes } };
		})
		.addNode('linkAuditNode', async (s:any) => {
			emit(hooks, 'audit:start');
			try {
				const draft = String(s?.draft || '');
				const urls = Array.from(new Set(Array.from(draft.matchAll(/https?:\/\/[^\s)]+/g)).map(m=>m[0]).slice(0, 100)));
				if (urls.length === 0) { emit(hooks,'audit:skip'); return { linkAudit: { checked: 0, dead: [] } }; }
				const tool:any = tools.find((t:any)=> t?.name === 'url_check');
				if (!tool) { emit(hooks,'audit:skip'); return {}; }
				const resStr = await tool.invoke({ urls, timeoutSec: 6 });
				let res:any = {}; try { res = JSON.parse(String(resStr||'{}')); } catch {}
				const dead = Array.isArray(res?.results) ? res.results.filter((r:any)=> !(r?.ok) ).map((r:any)=> ({ url: r.url, status: r.status })) : [];
				emit(hooks, 'audit:done', { checked: urls.length, dead: dead.length });
				return { linkAudit: { checked: urls.length, dead } };
			} catch (e) { emit(hooks,'audit:error',{ error: String(e)}); return {}; }
		})
		.addNode('selfJudgeNode', async (s:any) => {
			emit(hooks, 'judge:start');
			const draft = String(s?.draft || '');
			const len = draft.length;
			const linkCount = (draft.match(/https?:\/\//g) || []).length;
			// 強制來源數≥10
			const minLinks = 15;
			const hasRisk = /(風險|風險評估|公司挑戰|行業風險)/.test(draft);
			const hasAdvice = /(投資建議|建議)/.test(draft);
			const hasNumber = /(\d{2,}|%)/.test(draft);
			const hasSpeculation = /(可能|预?計|有望|或將|大概率|猜測|推測)/.test(draft);
			const chartsPlanned = Number((s?.chartSpecs||[]).length || 0);
			const chartsMin = 8; // 至少8張圖表
			const crawlerOk = Number((s?.crawlerStats?.selected || s?.crawlerStats?.fetched || 0));
			const deadLinks = Array.isArray((s as any)?.linkAudit?.dead) ? (s as any).linkAudit.dead.length : 0;
			// 相關性覆蓋：核心問題命中與關鍵詞命中
			const rq:string[] = Array.isArray(s?.coreQuestions)? s.coreQuestions : [];
			let relHits = 0; for (const q of rq) { try { if (q && draft.toLowerCase().includes(String(q).toLowerCase().slice(0,80))) relHits++; } catch {} }
			const kw:string[] = Array.isArray(s?.keywords)? s.keywords : [];
			let kwHits = 0; for (const k of kw) { try { if (k && draft.toLowerCase().includes(String(k).toLowerCase())) kwHits++; } catch {} }
			const relOk = (rq.length === 0 ? true : (relHits >= Math.ceil(rq.length * 0.6))) && (kw.length === 0 ? true : (kwHits >= Math.max(1, Math.floor(kw.length * 0.4))));
			// 核心數據缺失檢查：prices/tsFundamentals/extFundamentals/compare
			const pricesArr:any[] = Array.isArray(s?.data?.prices?.data) ? s.data.prices.data : (Array.isArray(s?.data?.prices) ? s.data.prices : []);
			const pricesMissing = !(Array.isArray(pricesArr) && pricesArr.length >= 10);
			const tsMissing = !(s?.tsFundamentals && Array.isArray(s?.tsFundamentals?.timeseries?.result) && s.tsFundamentals.timeseries.result.length);
			const extMissing = !s?.extFundamentals;
			const compareOk = !!(s?.compare && Object.keys(s.compare||{}).length);
			const criticalMissing = pricesMissing && tsMissing; // 價格與時序同時缺
			const needDataRepair = criticalMissing || extMissing || !compareOk;
			// 提高標準：長度≥9000字符（約≥7頁A4）、來源≥15、需包含風險/建議/數字，且不得含推測性措辭，圖表≥8
			const needRepair = (len < 9000) || (linkCount < minLinks) || !hasRisk || !hasAdvice || !hasNumber || hasSpeculation || (chartsPlanned < chartsMin) || (deadLinks > 0) || !relOk || needDataRepair;
			emit(hooks, 'judge:result', { needRepair, len, linkCount, hasRisk, hasAdvice, hasNumber, chartsPlanned, crawlerOk, deadLinks, relHits, kwHits, rq: rq.length, kwTotal: kw.length, pricesMissing, tsMissing, extMissing, compareOk });
			return { needRepair };
		})
		.addNode('enrichWithTavilyNode', async (s: any) => {
			emit(hooks, 'log', { data: { message: 'enrich: will run tavilyAgent + companyResearchAgent (uses Tavily)' } });
			emit(hooks, 'enrich:start');
			try {
				const q = String(input.prompt || '').trim();
				const symbol = String(s?.symbol || '').trim();
				let tavilyMd = '';
				let companyMd = '';
				try {
					const tr = await runTavilyResearchAgent({ query: q, maxResults: 12, extractTopK: 8, timeRange: 'month', timeoutSec: 60 });
					tavilyMd = String(tr?.markdown || '');
					emit(hooks, 'enrich:log', { via: 'tavilyAgent', len: tavilyMd.length });
				} catch (e) { emit(hooks, 'enrich:log', { via: 'tavilyAgent', error: String(e) }); }
				if (symbol) {
					try {
						const cr = await runCompanyResearchAgent({ symbol, market: /\.HK$/i.test(symbol)?'hk':'us', searchMaxResults: 12, extractTopK: 8, timeRange: 'month', range: s?.range || '1y', interval: s?.interval || '1d', timeoutSec: 60 });
						companyMd = String(cr?.markdown || '');
						emit(hooks, 'enrich:log', { via: 'companyResearchAgent', len: companyMd.length });
					} catch (e) { emit(hooks, 'enrich:log', { via: 'companyResearchAgent', error: String(e) }); }
				}
				// 若關鍵結構性數據缺失，主動補拉 fundamentals_v11 與 fundamentals_timeseries
				const isHK = /\.HK$/i.test(symbol);
				let ext:any = null; let tsJ:any = null; let pricesFromTs:any[] = [];
				try {
					if (!s?.extFundamentals && symbol) {
						const v11:any = tools.find((t:any)=> t?.name === 'fundamentals_v11');
						if (v11) {
							const resStr = await v11.invoke({ symbols: symbol, lang: 'zh-Hant-HK', region: isHK?'HK':'US', market: isHK?'hk':'us', formatted: true, quoteTypesFilter: 'equity' });
							try { ext = JSON.parse(String(resStr||'{}')); } catch { ext = null; }
							emit(hooks,'enrich:log',{ via: 'fundamentals_v11', ok: !!ext });
						}
					}
				} catch {}
				try {
					const needTs = !s?.tsFundamentals || !Array.isArray(s?.data?.prices) || !(s?.data?.prices?.length);
					const tsTool:any = tools.find((t:any)=> t?.name === 'fundamentals_timeseries');
					if (tsTool && symbol && needTs) {
						const resStr = await tsTool.invoke({ symbol, lang: 'zh-Hant-HK', region: isHK?'HK':'US', market: isHK?'hk':'us', merge: false, padTimeSeries: true, timeoutSec: 12 });
						try { tsJ = JSON.parse(String(resStr||'{}')); } catch { tsJ = null; }
						try {
							const r = Array.isArray(tsJ?.timeseries?.result) ? tsJ.timeseries.result[0] : null;
							const tsArr:number[] = Array.isArray(r?.timestamp) ? r.timestamp : [];
							let closes:number[] = [];
							try { closes = (Array.isArray(r?.indicators?.quote) && r.indicators.quote[0]?.close) ? r.indicators.quote[0].close : []; } catch {}
							for (let i=0;i<Math.min(tsArr.length, closes.length);i++) {
								const t = Number(tsArr[i]); const c = Number(closes[i]);
								if (Number.isFinite(t) && Number.isFinite(c)) {
									const ms = t>1e12 ? t : t*1000;
									pricesFromTs.push({ date: new Date(ms).toISOString().slice(0,10), close: c });
								}
							}
						} catch {}
						emit(hooks,'enrich:log',{ via: 'fundamentals_timeseries', ok: !!tsJ, prices: pricesFromTs.length });
					}
				} catch {}
				const combined = [tavilyMd, companyMd].filter(Boolean).join('\n\n');
				const addendum = combined ? (`\n\n---\n\n### 補充資料彙編\n\n${combined.slice(0, 16000)}`) : '';
				const newDraft = String(s?.draft || '') + addendum;
				const summary = combined ? `補充長度=${combined.length}` : '無補充內容';
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Enrichment Agent', task: '補充檢索與提取', summary } ];
				emit(hooks, 'enrich:done', { added: combined.length });
				const extra:any = {};
				if (ext) extra.extFundamentals = ext;
				if (tsJ) extra.tsFundamentals = tsJ;
				if (pricesFromTs.length) extra.data = { ...(s?.data||{}), prices: pricesFromTs };
				return { draft: newDraft, flowSummaries: updated, ...extra };
			} catch (e) {
				emit(hooks, 'enrich:error', { error: String(e) });
				return {};
			}
		})
		.addNode('repairNode', async (s:any) => {
			emit(hooks, 'repair:start');
			const llm = createRoleLLM('repair');
			// 使用帶工具的 AgentExecutor 進行最多4次補全與查證
			const plan = s?.searchPlan || await buildDynamicSearchPlan(s);
			const prompt = ChatPromptTemplate.fromMessages([
				['system', escapeCurlyBraces('你是"檢查修正Agent"。目標：校驗並補全投資分析草稿，確保數據與結論可追溯且非臆造。規則：\n1) 必須優先使用 tavily_search/tavily_extract/tavily_crawl/tavily_map 與 pdf_extract 查證與替換不可達鏈接；最多8次工具調用。\n2) 如為港股，優先調用 fundamentals_v11 交叉驗證關鍵數據；\n3) 優先使用已有 research/quant/compare/extFundamentals 中的內容；不能證實的內容要刪除或標註"未知"。\n4) 「參考與來源」章節需重構：嚴禁出現「未知」；僅使用 citations 或已通過 url_check 的連結；為無標題的連結生成「域名｜關鍵詞」作為標題；儘量保留≥15條，不足則全部列出現有來源。\n5) 必須逐條回答 coreQuestions，並按 mustSections 補齊相關內容；若與 intentFocus 不一致的段落應合併或刪除。\n6) 正文需達到≥6000字等效，合理分節與小標題。\n7) 嚴禁編造來源或數據；所有新增關鍵事實請附來源（標題+URL，儘量近期，至少5條引用）。')],
				['human', escapeCurlyBraces(`用戶問題：${(s?.refinedPrompt)|| input.prompt}`)],
				['human', escapeCurlyBraces(`用戶畫像（needProfile）：${JSON.stringify(s?.needProfile||{})}`)],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`已有research摘要：${JSON.stringify(lightSummaries((s.flowSummaries||[]).slice(-8)))}`)],
				['human', escapeCurlyBraces(`量化：${JSON.stringify(s.quant||{})}`)],
				['human', escapeCurlyBraces(`對比：${JSON.stringify(s.compare||{})}`)],
				['human', escapeCurlyBraces(`外部基本面（節選）：${JSON.stringify((s?.extFundamentals||{})).slice(0, 1800)}`)],
				['human', escapeCurlyBraces(`死鏈統計：${JSON.stringify(((s as any)?.linkAudit||{}))}`)],
				['human', escapeCurlyBraces(`搜索計劃JSON：${JSON.stringify(plan).slice(0, 3000)}`)],
				['human', escapeCurlyBraces(`citations（供重構參考與來源使用）：${JSON.stringify((s?.citations||[])).slice(0, 6000)}`)],
				['human', escapeCurlyBraces(`intentFocus=${String(s?.intentFocus||'')}; coreQuestions=${JSON.stringify(s?.coreQuestions||[])}; mustSections=${JSON.stringify(s?.mustSections||[])}`)],
				['human', escapeCurlyBraces(`草稿：\n${String(s.draft||'').slice(0,12000)}`)],
				['placeholder','{agent_scratchpad}']
			]);
			try {
				const agent = await createOpenAIToolsAgent({ llm, tools, prompt });
				const executor = new AgentExecutor({ agent, tools, maxIterations: 10 });
				const result = await executor.invoke({ input: '請輸出修正後Markdown（僅輸出Markdown正文）。' });
				const fixed = String((result as any)?.output || '');
				emit(hooks, 'repair:done', { length: fixed.length });
				const summary = await summarizeForSupervisor(createRoleLLM, '修正補全完成');
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Repair Agent', task: '檢查修正', summary } ];
				return { draft: fixed || s.draft, flowSummaries: updated, searchPlan: plan };
			} catch (e) {
				emit(hooks, 'repair:done', { error: String(e) });
				return {};
			}
		})
		.addNode('chartAgentNode', async (s: any) => {
			emit(hooks, 'charts:start');
			const llm = createRoleLLM('charts');
			// 先嘗試根據 chartPlan 直接構建同業對比圖（PE/PS/PB/ROE）
			try {
				const plan:string[] = Array.isArray(s?.chartPlan)? s.chartPlan : [];
				const wantPeers = plan.some(x=> ['ROE_PEERS','PE_PEERS','PS_PEERS','PB_PEERS'].includes(String(x)));
				let preBuilt:any[] = [];
				if (wantPeers && s?.extFundamentalsPeers?.quoteSummary?.result) {
					const results = s.extFundamentalsPeers.quoteSummary.result as any[];
					const getSym = (r:any)=> String(r?.price?.symbol||'');
					const mkBar = (keyPath:string[], title:string)=>{
						const labels:string[] = [];
						const data:number[] = [];
						for (const r of results) {
							const sym = getSym(r); if (!sym) continue;
							let v:any = r; for (const k of keyPath) { v = (v||{})[k]; }
							const num = Number(v?.raw ?? v); if (!Number.isFinite(num)) continue;
							labels.push(sym); data.push(Number(num));
						}
						if (labels.length>=2) return { id: `${keyPath.join('_').toLowerCase()}_bar`, engine: 'chartjs', type: 'bar', title, description: '', data: { labels, datasets: [{ label: title, data }] }, options: {} };
						return null;
					};
					if (plan.includes('ROE_PEERS')) {
						const c = mkBar(['morningstarFinancials','trailingROE','reportedValue'], 'ROE 對比'); if (c) preBuilt.push(c);
					}
					if (plan.includes('PE_PEERS')) {
						const c = mkBar(['morningstarFinancials','trailingPERatio','reportedValue'], 'PE 對比'); if (c) preBuilt.push(c);
					}
					if (plan.includes('PS_PEERS')) {
						const c = mkBar(['morningstarFinancials','trailingPSRatio','reportedValue'], 'PS 對比'); if (c) preBuilt.push(c);
					}
					if (plan.includes('PB_PEERS')) {
						const c = mkBar(['morningstarFinancials','trailingPBRatio','reportedValue'], 'PB 對比'); if (c) preBuilt.push(c);
					}
					if (preBuilt.length>=2) {
						emit(hooks,'charts:prefill',{ count: preBuilt.length });
						return { chartSpecs: preBuilt.slice(0,6) };
					}
				}
			} catch {}
			const prompt = ChatPromptTemplate.fromMessages([
				['system', escapeCurlyBraces('你是圖表化Agent，根據 research/data/quant/compare 與最終草稿內容，輸出需可視化的重點並生成圖表規格JSON。只輸出JSON陣列，陣列每項格式:{"id":"chart1","type":"bar|line|pie","title":"...","description":"...","data":{labels:[],datasets:[{label:"...",data:[...]}]},"options":{},"engine":"chartjs"}。限制最多6個圖表；所有數據需嚴格來源於已有上下文（extFundamentals/本地API/已抓取來源），不可臆造或估算。')],
				['human', escapeCurlyBraces(`精煉需求：${(s?.refinedPrompt)|| input.prompt}`)],
				['human', escapeCurlyBraces(`用戶畫像：${JSON.stringify(s?.needProfile||{})}`)],
				['human', escapeCurlyBraces(`方向/標的：${JSON.stringify({ direction: s?.reportDirection||'', symbols: s?.primarySymbols||[] })}`)],
				['human', escapeCurlyBraces(`用戶問題：${input.prompt}`)],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`research 摘要：${JSON.stringify((s.flowSummaries||[]).slice(-6))}`)],
				['human', escapeCurlyBraces(`外部基本面（節選）：${JSON.stringify((s?.extFundamentals||{})).slice(0, 1500)}`)],
				['human', escapeCurlyBraces(`同行代碼：${JSON.stringify(s?.peerSymbols||[])}`)],
				['human', escapeCurlyBraces(`外部同行基本面（節選）：${JSON.stringify((s?.extFundamentalsPeers||{})).slice(0, 1500)}`)],
				['human', escapeCurlyBraces(`quant：${JSON.stringify(s.quant||{})}`)],
				['human', escapeCurlyBraces(`compare：${JSON.stringify(s.compare||{})}`)],
				['human', escapeCurlyBraces(`圖表計劃：${JSON.stringify(s?.chartPlan||[])}`)],
				['human', escapeCurlyBraces(`請只輸出JSON陣列，不要任何多餘文字。`)]
			]);
			try {
				const res:any = await llm.invoke(await prompt.formatMessages({}));
				let specs:any[] = [];
				try { const parsed = JSON.parse(String(res?.content||'[]')); if (Array.isArray(parsed)) specs = parsed.slice(0,6); } catch {}
				// 解析草稿中的 Markdown 表格，補充為 bar 圖
				const tableCharts = extractTableChartsFromMarkdown(String(s.draft||''), Math.max(0, 6 - specs.length));
				const autoCharts = generateChartsFromState(s, Math.max(0, 6 - specs.length - tableCharts.length));
				const merged = [...specs, ...tableCharts, ...autoCharts].filter((c:any)=>{
					try {
						const ds = Array.isArray(c?.data?.datasets) ? c.data.datasets : [];
						const labelsOk = Array.isArray(c?.data?.labels) && c.data.labels.length >= 2;
						const hasNonZero = ds.some((d:any)=> Array.isArray(d?.data) && d.data.some((v:any)=> (typeof v==='number' && isFinite(v) && Math.abs(v) > 1e-12) ));
						const hasXY = ds.some((d:any)=> Array.isArray(d?.data) && d.data.some((v:any)=> (v && typeof v==='object' && isFinite(v.x) && isFinite(v.y)) ));
						return (labelsOk && (hasNonZero || hasXY));
					} catch { return false; }
				}).slice(0,6);
				// 清洗：移除空/長度不匹配的數據集；若全部被移除則丟棄該圖
				const sanitize = (c:any)=>{
					try {
						const labels:any[] = Array.isArray(c?.data?.labels)? c.data.labels : [];
						const ds:any[] = Array.isArray(c?.data?.datasets)? c.data.datasets : [];
						const nds = ds.map((d:any)=>{
							const arr = Array.isArray(d?.data)? d.data.map((v:any)=> Number.isFinite(Number(v))? Number(v) : v) : [];
							const okLen = arr.length === labels.length || arr.some((v:any)=> v && typeof v==='object');
							const nonZero = arr.some((v:any)=> typeof v==='number' && Math.abs(Number(v))>1e-12);
							const hasXY = arr.some((v:any)=> v && typeof v==='object' && isFinite(v.x) && isFinite(v.y));
							if (!okLen) return null;
							if (!(nonZero || hasXY)) return null;
							return { ...d, data: arr };
						}).filter(Boolean);
						if (!nds.length) return null;
						return { ...c, data: { ...c.data, datasets: nds } };
					} catch { return null; }
				};
				let cleaned = merged.map(sanitize).filter(Boolean);
				// 若圖表仍不足，嘗試用 citations 與 tavily 檢索補齊（解析 Markdown 表格）
				if (cleaned.length < 4) {
					try {
						const ext:any = tools.find((t:any)=> t?.name === 'tavily_extract');
						const cites: Array<{url:string,title?:string}> = Array.isArray(s?.citations)? s.citations : [];
						const urls:string[] = Array.from(new Set(cites.map((x:any)=> String(x?.url||'')).filter(Boolean))).slice(0, 12);
						if (ext && urls.length) {
							const rStr = await ext.invoke({ urls, format: 'markdown', extractDepth: 'basic' });
							let j:any={}; try{ j=JSON.parse(String(rStr||'{}')); }catch{}
							const items = Array.isArray(j?.results)? j.results : [];
							for (const it of items) {
								const md = String(it?.content || it?.raw_content || '');
								const add = extractTableChartsFromMarkdown(md, Math.max(0, 6 - cleaned.length));
								for (const c of add) cleaned.push(c);
								if (cleaned.length >= 6) break;
							}
						}
					} catch {}
				}
				if (cleaned.length < 4) {
					try {
						const search:any = tools.find((t:any)=> t?.name === 'tavily_search');
						const extract:any = tools.find((t:any)=> t?.name === 'tavily_extract');
						if (search && extract) {
							const sym = String(s?.symbol||'');
							const kws = Array.isArray(s?.keywords)? s.keywords.slice(0,4).join(' ') : '';
							const q = `${sym} 出貨量 市場份額 排名 數據 ${kws}`.trim();
							const sStr = await search.invoke({ q, max_results: 6, include_answers: false, include_images: false, days: 365 });
							let js:any={}; try{ js=JSON.parse(String(sStr||'{}')); }catch{}
							const urls = Array.isArray(js?.results)? js.results.map((r:any)=> r?.url).filter(Boolean).slice(0, 10) : [];
							if (urls.length) {
								const eStr = await extract.invoke({ urls: urls.slice(0, 10), format: 'markdown', extractDepth: 'basic' });
								let ej:any={}; try{ ej=JSON.parse(String(eStr||'{}')); }catch{}
								const items = Array.isArray(ej?.results)? ej.results : [];
								for (const it of items) {
									const md = String(it?.content || it?.raw_content || '');
									const add = extractTableChartsFromMarkdown(md, Math.max(0, 6 - cleaned.length));
									for (const c of add) cleaned.push(c);
									if (cleaned.length >= 6) break;
								}
							}
						}
					} catch {}
				}
				// 如果包含敏感性圖，輸出網格元數據
				try {
					const sens = cleaned.find((c:any)=> c?.id === 'valuation_sensitivity');
					if (sens?.options?.meta) emit(hooks, 'log', { data: { message: `sensitivity: grid=${sens.options.meta.grid?.w}x${sens.options.meta.grid?.g} base=${sens.options.meta.baseWacc}/${sens.options.meta.baseG} evRange=[${sens.options.meta.evMin},${sens.options.meta.evMax}]` } });
				} catch {}
				emit(hooks, 'charts:done', { count: cleaned.length });
				return { chartSpecs: cleaned };
			} catch (e) {
				emit(hooks, 'charts:error', { error: String(e) });
				return { chartSpecs: extractTableChartsFromMarkdown(String(s.draft||''), 3) };
			}
		})
		.addNode('formatterNode', async (s: any) => {
			emit(hooks, 'publishing:plan', { items: [{ id: 1, title: `${s.symbol || ''} 報告` }] });
			const llm = createRoleLLM('publisher');
			const prompt = ChatPromptTemplate.fromMessages([
				['system', escapeCurlyBraces('你是前端出版Agent，請把以下Markdown內容轉為完整的響應式HTML頁面，使用Tailwind CSS類名進行布局與配色；輸出完整HTML字串，包含 <html> <head>（需引入 <link rel="stylesheet" href="/vendor/tailwind-2.2.19.min.css"> 與 <link rel="stylesheet" href="/vendor/fonts.css"> 與 <link rel="stylesheet" href="/vendor/report-theme.css">）與<body>。禁止引用外部CDN。頁面包含：品牌頭(innoxAI)、標題區、摘要卡片、章節標題、段落、列表、表格（如有）、引用、分隔線；可加入色塊、徽章、提示條。若有圖表規格JSON，請在正文中插入對應 <canvas id>，並在<body>末尾加入 <script src="/vendor/chart.umd.min.js"></script> 與一段初始化代碼，使用 new Chart(canvas, {type,data,options}) 渲染；如果外鏈不可達，HTML本身仍應可被正常打開（後續會由服務端內聯資源）。不要解釋文字，只輸出HTML。')],
				['human', escapeCurlyBraces(`品牌：innoxAI`)],
				['human', escapeCurlyBraces(`標題：${(s?.refinedPrompt || input.prompt || input.symbol || '').slice(0,120)}`)],
				['human', escapeCurlyBraces(`當前時間：${(s?.now?.iso)||''}`)],
				['human', escapeCurlyBraces(`圖表規格JSON：${JSON.stringify(s.chartSpecs||[]).slice(0,8000)}`)],
				['human', escapeCurlyBraces(`Markdown：\n${String(s.draft || '').slice(0,12000)}`)]
			]);
			try {
				const r:any = await llm.invoke(await prompt.formatMessages({}));
				let html = String(r?.content || '');
				// 保底：若模型未生成完整HTML，使用降級渲染（Tailwind + 簡單Markdown轉HTML + Chart初始化）
				if (!/\<html[\s>]/i.test(html)) {
					const md = String(s?.draft||'');
					const simpleMdToHtml = (m:string) => {
						let h = m.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
						// 標題
						h = h.replace(/^######\s?(.*)$/gm,'<h6 class="text-sm font-semibold mt-6 mb-2">$1</h6>');
						h = h.replace(/^#####\s?(.*)$/gm,'<h5 class="text-base font-semibold mt-6 mb-2">$1</h5>');
						h = h.replace(/^####\s?(.*)$/gm,'<h4 class="text-lg font-semibold mt-6 mb-2">$1</h4>');
						h = h.replace(/^###\s?(.*)$/gm,'<h3 class="text-xl font-bold mt-6 mb-3">$1</h3>');
						h = h.replace(/^##\s?(.*)$/gm,'<h2 class="text-2xl font-bold mt-8 mb-4">$1</h2>');
						h = h.replace(/^#\s?(.*)$/gm,'<h1 class="text-3xl font-extrabold mt-8 mb-4">$1</h1>');
						// 粗斜體
						h = h.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>');
						h = h.replace(/\*(.*?)\*/g,'<em>$1</em>');
						// 列表
						h = h.replace(/^(?:-\s.+\n?)+/gm, (block)=>{
							const items = block.trim().split(/\n/).map(l=> l.replace(/^-\s?/,'')).map(t=> `<li class="ml-4">${t}</li>`).join('');
							return `<ul class="list-disc pl-5 space-y-1 my-3">${items}</ul>`;
						});
						// 段落
						h = h.replace(/^(?!<h\d|<ul|<li|<table|<\/)(.+)$/gm,'<p class="my-2 leading-7">$1</p>');
						return h;
					};
					const bodyHtml = simpleMdToHtml(md);
					const charts = Array.isArray(s?.chartSpecs)? s.chartSpecs : [];
					const canvases = charts.map((c:any)=> `<div class="my-6"><h3 class="text-lg font-semibold mb-2">${c?.title||''}</h3><canvas id="${c?.id||''}"></canvas></div>`).join('');
					const chartInit = `\n<script src="/vendor/chart.umd.min.js"></script>\n<script>\ntry{\nconst specs=${JSON.stringify(charts||[])};\nspecs.forEach(function(c){try{var el=document.getElementById(c.id); if(!el) return; new Chart(el.getContext('2d'), {type:c.type,data:c.data,options:c.options||{responsive:true}});}catch(e){}});\n}catch(e){}\n</script>`;
					html = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${(s?.refinedPrompt || input.prompt || '').slice(0,120)}</title><link rel="stylesheet" href="/vendor/tailwind-2.2.19.min.css"/><link rel="stylesheet" href="/vendor/fonts.css"/><link rel="stylesheet" href="/vendor/report-theme.css"/></head><body class="bg-gray-50 text-gray-900"><header class="border-b bg-white"><div class="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between"><div class="text-xl font-bold">innoxAI</div><div class="text-sm text-gray-500">${(s?.now?.iso)||''}</div></div></header><main class="max-w-6xl mx-auto px-6 py-8"><h1 class="text-3xl font-extrabold mb-6">${(s?.refinedPrompt || input.prompt || '').slice(0,120)}</h1><article class="prose prose-slate max-w-none">${bodyHtml}</article>${canvases}</main>${chartInit}</body></html>`;
				}
				return { styledDoc: html };
			} catch (e) {
				// 即使LLM失敗，也做最簡降級輸出
				try {
					const md = String(s?.draft||'');
					const html = `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><link rel="stylesheet" href="/vendor/tailwind-2.2.19.min.css"/><link rel="stylesheet" href="/vendor/fonts.css"/><link rel="stylesheet" href="/vendor/report-theme.css"/></head><body class="p-6"><pre class="whitespace-pre-wrap">${md.replace(/[&<>]/g, (x)=> ({'&':'&amp;','<':'&lt;','>':'&gt;'} as any)[x])}</pre><script src="/vendor/chart.umd.min.js"></script></body></html>`;
					return { styledDoc: html };
				} catch { return { styledDoc: '' }; }
			}
		})
		.addNode('publishingNode', async (s: any) => {
			emit(hooks, 'publishing:item:start', { index: 1, total: 1 });
			emit(hooks, 'publishing:item:done', { index: 1, total: 1 });
			emit(hooks, 'publishing:done', { count: 1 });
			// 明確發送完成與進度100%，避免前端卡在"生成中"
			try { emit(hooks, 'progress', { percent: 100 }); } catch {}
			try { emit(hooks, 'complete', { done: true }); } catch {}
			return { published: { count: 1 } };
		})
		.addNode('evidenceSynthesisNode', async (s:any) => {
			emit(hooks, 'analytics:start');
			const llm = createRoleLLM('reviewer');
			try {
				const ctx = {
					flow: lightSummaries((s.flowSummaries||[]).slice(-12)),
					risk: String(s?.riskDeepDive||'').slice(0, 8000),
					analyst: String(s?.analystInsights||'').slice(0, 8000),
					company: String(s?.companyMd||'').slice(0, 6000),
					ext: String(JSON.stringify(s?.extFundamentals||{})).slice(0, 4000),
					need: s?.needProfile || {},
					prompt: (s?.refinedPrompt)|| input.prompt
				};
				const prompt = ChatPromptTemplate.fromMessages([
					['system', escapeCurlyBraces('你是"證據彙編Agent"。任務：從上下文提煉"證據清單與時間線"。輸出Markdown，包含：\n1) 近期重要事件時間線（≤12條，時間 | 事件 | 來源[n]）。\n2) 證據清單（至少10條，標題 | 來源機構 | URL；保留原文片段≤200字，僅摘自已知來源）。\n3) 來源統計：權威來源占比、時間新鮮度概況。嚴禁臆造。')],
					['human', escapeCurlyBraces(`上下文：${JSON.stringify(ctx)}`)]
				]);
				const r:any = await llm.invoke(await prompt.formatMessages({}));
				const evidenceMd = String(r?.content || '');
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Evidence Agent', task: '證據清單與時間線', summary: '彙編完成' } ];
				return { evidenceMd, flowSummaries: updated };
			} catch (e) { return {}; }
		})
		.addNode('citationCollectorNode', async (s:any) => {
			emit(hooks, 'log', { data: { message: 'citations: collecting links from flow and draft' } });
			const texts: string[] = [];
			try { texts.push(String(s?.draft||'')); } catch {}
			try { texts.push(String(s?.companyMd||'')); } catch {}
			try { texts.push(String(s?.riskDeepDive||'')); } catch {}
			try { texts.push(String(s?.analystInsights||'')); } catch {}
			try { for (const it of (s?.flowSummaries||[])) { if (it?.raw) texts.push(String(it.raw)); } } catch {}
			const urlSet = new Set<string>();
			for (const t of texts) {
				for (const m of Array.from(String(t||'').matchAll(/https?:\/\/[^\s)]+/g))) { urlSet.add(m[0]); }
			}
			const urls = Array.from(urlSet).slice(0, 60);
			if (!urls.length) return { citations: [] };
			// 校驗可達
			let checked:any[] = [];
			try {
				const tool:any = tools.find((t:any)=> t?.name === 'url_check');
				if (tool) {
					const resStr = await tool.invoke({ urls, timeoutSec: 6 });
					let res:any = {}; try { res = JSON.parse(String(resStr||'{}')); } catch {}
					checked = Array.isArray(res?.results) ? res.results : [];
				}
			} catch {}
			const alive = checked.filter((r:any)=> r?.ok).map((r:any)=> r.url);
			const dead = checked.filter((r:any)=> !r?.ok).map((r:any)=> r.url);
			// 若來源不足，額外觸發 tavily_search 收集新鏈接
			let extraUrls:string[] = [];
			try {
				const SEARCH_MIN = 15;
				if (alive.length < SEARCH_MIN) {
					const search:any = tools.find((t:any)=> t?.name === 'tavily_search');
					if (search) {
						const qs:string[] = [];
						const sym = String(s?.symbol||'');
						if (sym) qs.push(`${sym} site:hkexnews.hk`, `${sym} investor relations`, `${sym} earnings presentation pdf`);
						for (const k of (Array.isArray(s?.keywords)? s.keywords.slice(0,6): [])) { qs.push(`${k} 最新 數據`, `${k} 報告 2024 2025`); }
						for (const qy of qs.slice(0,8)) {
							try { const rStr = await search.invoke({ q: qy, include_images: false, include_answers: false, max_results: 5, days: 365 });
								let j:any={}; try{ j=JSON.parse(String(rStr||'{}')); }catch{}
								const add = Array.isArray(j?.results)? j.results.map((x:any)=> x.url).filter(Boolean) : [];
								extraUrls.push(...add);
							} catch {}
						}
					}
				}
			} catch {}
			const more = Array.from(new Set(extraUrls)).slice(0, 30 - Math.min(30, alive.length));
			const allAlive = Array.from(new Set([...alive, ...more])).slice(0, 60);
			// 補標題（用 tavily_extract）
			let enriched: Array<{ title: string; url: string }>=[
			];
			try {
				const ext:any = tools.find((t:any)=> t?.name === 'tavily_extract');
				if (ext && allAlive.length) {
					const resStr = await ext.invoke({ urls: allAlive.slice(0, 30), format: 'markdown', extractDepth: 'basic' });
					let parsed:any = {}; try { parsed = JSON.parse(String(resStr||'{}')); } catch {}
					const items = Array.isArray(parsed?.results) ? parsed.results : [];
					for (const it of items) { enriched.push({ title: String(it?.title||it?.url||''), url: String(it?.url||'') }); }
				}
			} catch {}
			// 補充未提取到標題的鏈接
			const known = new Set(enriched.map(x=>x.url));
			for (const u of allAlive) { if (!known.has(u)) enriched.push({ title: u, url: u }); }
			emit(hooks,'citations:done',{ alive: allAlive.length, dead: dead.length, total: urls.length + more.length });
			return { citations: enriched };
		})
		.addNode('postJudgeNode', async (s:any) => {
			emit(hooks, 'judge:post:start');
			const charts = Array.isArray(s?.chartSpecs)? s.chartSpecs.length : 0;
			const cites = Array.isArray(s?.citations)? s.citations.length : 0;
			const loops = Number(s?.qLoops||0);
			const needMore = (charts < 6) || (cites < 20);
			const again = needMore && loops < 3; // 最多三次補強
			emit(hooks, 'judge:post:result', { charts, cites, loops, needMore, again });
			return { qLoops: again ? loops + 1 : loops, needRepair: again };
		})
		.addNode('frameworksNode', async (s:any) => {
			emit(hooks,'analytics:start');
			const llm = createRoleLLM('frameworks');
			try {
				const ctx = {
					flow: lightSummaries((s.flowSummaries||[]).slice(-12)),
					company: String(s?.companyMd||'').slice(0,6000),
					analyst: String(s?.analystInsights||'').slice(0,6000),
					risk: String(s?.riskDeepDive||'').slice(0,6000),
					ext: String(JSON.stringify(s?.extFundamentals||{})).slice(0,3000),
					need: s?.needProfile||{},
					prompt: (s?.refinedPrompt)||''
				};
				const prompt = ChatPromptTemplate.fromMessages([
					['system', escapeCurlyBraces('你是戰略分析Agent。請基於上下文生成完整的 SWOT、波特五力與 PESTEL 分析，使用中文Markdown輸出。要求：\n1) 每個模型分節標題清晰（SWOT/五力/PESTEL），每點不超過2-3句，盡量量化。\n2) 僅使用已知上下文與可信來源，不得臆造；若資訊不足，標註「資料不足」。\n3) 若上下文包含近期新聞/公告，請體現在 Opportunities 或 Threats。')],
					['human', escapeCurlyBraces(`上下文：${JSON.stringify(ctx)}`)]
				]);
				const r:any = await llm.invoke(await prompt.formatMessages({}));
				const fw = String(r?.content||'');
				const updated = [ ...(s.flowSummaries||[]), { agent: 'Frameworks Agent', task: 'SWOT/五力/PESTEL', summary: await summarizeForSupervisor(createRoleLLM, fw.slice(0,2000)) } ];
				return { frameworksMd: fw, flowSummaries: updated };
			} catch { return {}; }
		})
		.addEdge(START, 'timeInitNode')
		.addEdge('timeInitNode', 'questionAnalysisNode')
		.addEdge('questionAnalysisNode', 'outlinePlannerNode')
		.addEdge('outlinePlannerNode', 'planner')
		.addEdge('planner', 'taskPlannerNode')
		.addConditionalEdges('taskPlannerNode', (s:any)=> (s?.runSQ ? 'structuredQueryNode' : 'dataNode'))
		.addConditionalEdges('supervisorNode', (s:any) => {
			const n = String(s?.supervisor?.next || 'FINISH').toUpperCase();
			if (n === 'STRUCTURED_QUERY') return 'structuredQueryNode';
			if (n === 'ANALYTICS') return 'analyticsAgentNode';
			if (n === 'RISK') return 'riskAgentNode';
			return 'finalAnswerNode';
		})
		.addEdge('structuredQueryNode', 'crawlerAgentNode')
		.addEdge('crawlerAgentNode', 'companyResearchNode')
		.addEdge('companyResearchNode', 'peerDiscoveryNode')
		.addEdge('peerDiscoveryNode', 'externalFundamentalsNode')
		.addEdge('externalFundamentalsNode', 'externalFundamentalsPeersNode')
		.addEdge('externalFundamentalsPeersNode', 'timeseriesFundamentalsNode')
		.addEdge('timeseriesFundamentalsNode', 'dataNode')
		.addEdge('dataNode', 'quantNode')
		.addConditionalEdges('quantNode', (s:any) => {
			const nexts:string[] = [];
			if (s?.runAnalytics) nexts.push('analyticsAgentNode');
			if (s?.runRisk) nexts.push('riskAgentNode');
			nexts.push('expansionAgentNode');
			nexts.push('valuationAgentNode');
			nexts.push('riskChallengesNode');
			nexts.push('analystInsightsNode');
			if (nexts.length === 0) return 'finalAnswerNode';
			return nexts;
		}, ['analyticsAgentNode','riskAgentNode','valuationAgentNode','riskChallengesNode','analystInsightsNode','expansionAgentNode'], 'mergeNode')
		.addEdge('analyticsAgentNode', 'mergeNode')
		.addEdge('riskAgentNode', 'mergeNode')
		.addEdge('expansionAgentNode', 'mergeNode')
		.addEdge('valuationAgentNode', 'mergeNode')
		.addEdge('riskChallengesNode', 'mergeNode')
		.addEdge('analystInsightsNode', 'mergeNode')
		.addEdge('mergeNode', 'evidenceSynthesisNode')
		.addEdge('evidenceSynthesisNode', 'citationCollectorNode')
		.addEdge('citationCollectorNode', 'frameworksNode')
		.addEdge('frameworksNode', 'finalAnswerNode')
		.addEdge('finalAnswerNode', 'reviewerNode')
		.addEdge('reviewerNode', 'linkAuditNode')
		.addEdge('linkAuditNode', 'selfJudgeNode')
		.addConditionalEdges('selfJudgeNode', (s:any)=> s?.needRepair ? 'enrichWithTavilyNode' : 'chartAgentNode')
		.addEdge('enrichWithTavilyNode', 'repairNode')
		.addEdge('repairNode', 'chartAgentNode')
					.addEdge('chartAgentNode', 'postJudgeNode')
			.addConditionalEdges('postJudgeNode', (s:any)=> s?.needRepair ? 'enrichWithTavilyNode' : 'formatterNode')
			.addEdge('formatterNode', 'publishingNode')
		.addEdge('publishingNode', END);

	const app = (graph as any).compile ? (graph as any).compile() : (graph as any).compile();
	const res = await app.invoke({ 
		symbol: input.symbol, 
		interval: input.interval || '1d', 
		range: input.range || '1y', 
		lang: input.lang || 'zh-Hant-HK',
		noSupervisor: !!input.noSupervisor,
		round: 0, svCount: 0, stepCount: 0, flowSummaries: []
	}, { recursionLimit: Math.min(200, (maxSteps || 40) + 10) });
	try { emit(hooks, 'complete', { done: true, draftLen: String(res?.draft||'').length, charts: Array.isArray((res as any)?.chartSpecs)? (res as any).chartSpecs.length : 0 }); } catch {}
	try {
		const md = String(res?.draft||'');
		const cites = Array.isArray((res as any)?.citations) ? (res as any).citations : [];
		const html = String((res as any)?.styledDoc||'');
		emit(hooks,'result',{ markdownLen: md.length, htmlLen: html.length, citations: cites.slice(0,20) });
	} catch {}
	return { markdown: res?.draft || '', artifacts: { plan: res?.plan, research: res?.research, quant: res?.quant, compare: res?.compare, publishing: res?.published, styledDoc: res?.styledDoc, tokens: tokenTotals, crawler: res?.crawlerStats, chartSpecs: (res as any)?.chartSpecs, citations: (res as any)?.citations } };
} 

// —— 本地緩存：研究報告 ——
function getFsAndPath() {
	try {
		const req: any = eval('require');
		return { fs: req('node:fs/promises') as typeof import('node:fs/promises'), path: req('node:path') as typeof import('node:path') };
	} catch { return { fs: null as any, path: null as any }; }
}

function sanitizeKey(input: string): string {
	return String(input || '').replace(/[^A-Za-z0-9_.-]+/g, '_');
}

async function ensureDir(dir: string) {
	const { fs } = getFsAndPath(); if (!fs) return;
	try { await fs.mkdir(dir, { recursive: true }); } catch {}
}

async function readIfExists(file: string): Promise<string | null> {
	const { fs } = getFsAndPath(); if (!fs) return null;
	try { return await fs.readFile(file, 'utf-8'); } catch { return null; }
}

async function writeFileSafe(file: string, content: string) {
	const { fs, path } = getFsAndPath(); if (!fs || !path) return;
	try { await ensureDir(path.dirname(file)); await fs.writeFile(file, content, 'utf-8'); } catch {}
}

export async function runOrLoadResearchReport(params: { symbol: string; lang?: string; prompt?: string; force?: boolean }, hooks?: any, callbacks?: any) {
	const { path } = getFsAndPath();
	const lang = params.lang || 'zh-Hant-HK';
	const key = sanitizeKey(params.symbol || 'UNKNOWN');
	const baseDir = path ? path.join(process.cwd(), 'public', 'reports', 'research') : '';
	const mdPath = path ? path.join(baseDir, `${key}.md`) : '';
	// 讀取已存在
	if (!params.force) {
		const cached = await readIfExists(mdPath);
		if (cached && cached.trim().length > 0) {
			return { markdown: cached, cached: true, path: mdPath };
		}
	}
	// 無緩存 -> 生成
	const r = await runGraphReport({ symbol: params.symbol, interval: '1d', range: '1y', lang, prompt: params?.prompt || `為 ${params.symbol} 生成完整研究報告（繁體中文），包含公司概況、財務、估值、風險與來源。` }, hooks, callbacks);
	const md = String(r?.markdown || '');
	if (md && md.trim().length > 0 && mdPath) { await writeFileSafe(mdPath, md); }
	return { markdown: md, cached: false, path: mdPath, artifacts: r?.artifacts };
} 

function extractSymbolsFromPrompt(q: string): string[] {
	try {
		const text = String(q || '');
		const set = new Set<string>();
		// 提取形如 0700.HK / 9988.HK / TCEHY / BABA 等代碼樣式
		const tickers = Array.from(text.matchAll(/\b([0-9]{3,4}\.HK|[A-Z]{3,6})(?![A-Za-z0-9])/g)).map(m=>m[1].toUpperCase());
		for (const t of tickers) set.add(t);
		return Array.from(set).slice(0, 5);
	} catch { return []; }
}

function extractSymbolsFromText(text: string): string[] {
	try {
		const set = new Set<string>();
		const tickers = Array.from(String(text||'').matchAll(/\b([0-9]{3,4}\.HK|[A-Z]{3,6})(?![A-Za-z0-9])/g)).map(m=>m[1].toUpperCase());
		for (const t of tickers) set.add(t);
		return Array.from(set).slice(0, 8);
	} catch { return []; }
}

async function buildDynamicSearchPlan(s: any): Promise<any> {
	try {
		const llm = createRoleLLM('queryPlanner');
		const prompt = ChatPromptTemplate.fromMessages([
			['system', escapeCurlyBraces('你是搜索規劃器。根據 symbol/市場/需求畫像/已知上下文，生成最重要的查詢與網站目標。僅輸出JSON：{"queries":[],"targets":["監管/交易所","公司IR/年報","主流財經","數據供應商"],"notes":"..."}；queries長度6~12；港股需包含港交所公告；避免重複。')],
			['human', escapeCurlyBraces(`symbol=${s?.symbol||''} market=${/\.HK$/i.test(String(s?.symbol||''))?'hk':'us'} time=${(s?.now?.iso)||''}`)],
			['human', escapeCurlyBraces(`refinedPrompt=${(s?.refinedPrompt)||''}`)],
			['human', escapeCurlyBraces(`needProfile=${JSON.stringify(s?.needProfile||{})}`)],
			['human', escapeCurlyBraces(`flowSummaries=${JSON.stringify(lightSummaries((s?.flowSummaries||[]).slice(-6)))}`)]
		]);
		const formattedMessages = await prompt.formatMessages({});
		const res: any = await (llm as any)?.invoke ? await (llm as any).invoke(formattedMessages) : undefined;
		let j: any = {};
		try {
			j = JSON.parse(String(res?.content || '{}'));
		} catch {}
		if (!Array.isArray(j?.queries) || j.queries.length < 6) throw new Error('bad plan');
		return { queries: j.queries.slice(0, 12), targets: Array.isArray(j.targets) ? j.targets : [], notes: String(j.notes || '') };
	} catch {
		const sym = String(s?.symbol||'');
		return { queries: [
			`${sym} 公司 概覽`, `${sym} 財報 指引`, `${sym} 業務 產品 戰略`,
			`${sym} 行業 趨勢`, `${sym} 競爭 對手`, `${sym} 風險 監管 公告`, `${sym} 投資者 關係 年報`
		], targets: ['監管/交易所','公司IR/年報','主流財經'], notes: 'fallback' };
	}
}

function createRoleLLM(arg0: string) {
	throw new Error('Function not implemented.');
}

