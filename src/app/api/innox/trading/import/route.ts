import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';
import { analyzeStatement, type ConvertResponse } from '@/utils/trading/statement-analytics';
import { runLLMPlain } from '@/../backend/services/LLMService';
import { uploadBuffer, isMinioEnabled } from '@/../backend/common/storage/minio';

const TIMEOUT_MS = 300_000;
const SYNC_TIMEOUT_MS = 60_000;

export const runtime = 'nodejs';
export const maxDuration = 300;

// 新的 NextFlow 配置（请在环境变量中配置）
const NEXTFLOW_API_URL = process.env.NEXTFLOW_API_URL || 'https://nextflowagent.com/api/v1/chat/completions';
const NEXTFLOW_API_KEY = process.env.NextFlowAgentspaf || '';

function sanitizeFilename(name: string) {
	return name.replace(/[^A-Za-z0-9_.-]/g, '_');
}

// 标准化工具：纠正类型、补齐缺省字段
function toNumber(v: any): number { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function asString(v: any): string { return (v == null) ? '' : String(v); }
function sanitizeJsonText(input: string): string {
  try {
    let s = input || '';
    // 去除代码块标记（若仍存在）
    s = s.replace(/```(?:json)?/gi, '').replace(/```/g, '');
    // 移除块注释与行注释
    s = s.replace(/\/\*[\s\S]*?\*\//g, '');
    s = s.replace(/(^|[^:])\/\/.*$/gm, '$1');
    // 移除对象/数组中的尾逗号
    s = s.replace(/,\s*([}\]])/g, '$1');
    // 移除 BOM 与不可见字符
    s = s.replace(/[\u200B-\u200D\uFEFF]/g, '');
    return s;
  } catch { return input; }
}

// 将 JSON 中 value 为简单“加减表达式”的位置化简为单个数字
function evaluatePlusMinusExpressions(input: string): string {
  try {
    return input.replace(/(:\s*)(-?\d+(?:\.\d+)?(?:\s*[+-]\s*-?\d+(?:\.\d+)?)+)(\s*(?=[,}\]]))/g, (_m, p1, expr, p3) => {
      try {
        const tokens = expr.split(/\s*([+-])\s*/).filter(t=> t.length>0);
        // 左结合地计算 + - 表达式
        let acc = parseFloat(tokens[0]);
        for (let i=1;i<tokens.length;i+=2) {
          const op = tokens[i];
          const val = parseFloat(tokens[i+1]);
          if (op === '+') acc += val; else acc -= val;
        }
        const numStr = Number.isFinite(acc) ? String(Number(acc.toFixed(6))) : '0';
        return `${p1}${numStr}${p3}`;
      } catch { return `${p1}0${p3}`; }
    });
  } catch { return input; }
}
function fmtDateYMD(iso?: string | null): string { try { if (!iso) return ''; const d = new Date(iso); const y = d.getFullYear(); const m = `${d.getMonth()+1}`.padStart(2,'0'); const dd = `${d.getDate()}`.padStart(2,'0'); return `${y}/${m}/${dd}`; } catch { return ''; } }
function fmtDateTime(iso?: string | null): string { try { if (!iso) return ''; const d = new Date(iso); const y = d.getFullYear(); const m = `${d.getMonth()+1}`.padStart(2,'0'); const dd = `${d.getDate()}`.padStart(2,'0'); const hh = `${d.getHours()}`.padStart(2,'0'); const mm = `${d.getMinutes()}`.padStart(2,'0'); const ss = `${d.getSeconds()}`.padStart(2,'0'); return `${y}/${m}/${dd} ${hh}:${mm}:${ss}`; } catch { return ''; } }

function mapActionToSide(action: string): string {
	const a = String(action || '').toUpperCase();
	if (a.includes('BUY') && a.includes('OPEN')) return '買入開倉';
	if (a.includes('BUY') && a.includes('CLOSE')) return '買入平倉';
	if (a.includes('SELL') && a.includes('OPEN')) return '賣出開倉';
	if (a.includes('SELL') && a.includes('CLOSE')) return '賣出平倉';
	if (a === 'BUY') return '買入';
	if (a === 'SELL') return '賣出';
	return asString(action);
}

function normalizeDirection(dir: string): string {
  const s = asString(dir);
  if (s.includes('收入')) return '增加';
  if (s.includes('支出')) return '減少';
  return s;
}

function sumFeesFromRich(fees: any): { commission: number; platform: number; settlement: number; activity: number; audit: number; subtotal: number } {
	const commission = toNumber(fees?.commission);
	const platform = toNumber(fees?.platform_fee ?? fees?.platform);
	// 清算/交收
	const settlement = toNumber(fees?.clearing_fees) + toNumber(fees?.option_settlement_fee) + toNumber(fees?.exchange_fees);
	// 監管/活動（歸入 activity + audit）
	const regulatory = toNumber(fees?.regulatory_fees);
	const interest = toNumber(fees?.interest); // 計入活動費用近似
	let others = 0;
	try { if (Array.isArray(fees?.other_fees)) others = fees.other_fees.reduce((s: number, f: any)=> s + toNumber(f?.amount), 0); } catch {}
	const activity = toNumber(fees?.activity) + regulatory + interest + others; // 近似歸集
	const audit = toNumber(fees?.audit);
	const subtotal = commission + platform + settlement + activity + audit;
	return { commission, platform, settlement, activity, audit, subtotal };
}

function normalizeTradeRow(r: any) {
	const fees = r?.fees || {};
	const nFees: any = {};
	for (const k of ['commission','platform','settlement','activity','audit']) nFees[k] = toNumber(fees[k]);
	const subtotal = (typeof r?.subtotal === 'number') ? toNumber(r.subtotal) : (toNumber(nFees.commission) + toNumber(nFees.platform) + toNumber(nFees.settlement) + toNumber(nFees.activity) + toNumber(nFees.audit));
	let datetime = asString(r?.datetime);
	if (!datetime) {
		const sd = asString(r?.settleDate);
		datetime = sd ? `${sd} 00:00:00` : '1970/01/01 00:00:00';
	}
	const sideStr = asString(r?.side);
	const isSell = sideStr.includes('賣') || sideStr.includes('卖') || sideStr.toLowerCase().includes('sell');
	const rawQty = toNumber(r?.qty);
	const qty = Math.abs(rawQty);
	return {
		side: asString(r?.side),
		code: asString(r?.code),
		name: asString(r?.name),
		market: asString(r?.market),
		currency: asString(r?.currency),
		datetime,
		settleDate: asString(r?.settleDate || datetime.split(' ')[0]),
		qty,
		price: toNumber(r?.price),
		amount: toNumber(r?.amount),
		delta: (Number.isFinite(Number(r?.delta)) && toNumber(r?.delta) !== 0) ? toNumber(r?.delta) : (((sideStr.includes('買') || sideStr.includes('买') || sideStr.toLowerCase().includes('buy')) ? -Math.abs(toNumber(r?.amount)) : Math.abs(toNumber(r?.amount))) - subtotal),
		fees: nFees,
		subtotal,
		assetClass: asString(r?.assetClass || r?.asset_class || ''),
		instrumentType: asString(r?.instrumentType || r?.instrument_type || ''),
	};
}

function fromRichSchema(p: any): ConvertResponse | null {
	try {
		if (!p || (!p.statement_meta && !Array.isArray(p?.accounts))) return null;
		const meta = p.statement_meta || {};
		const acc0 = Array.isArray(p.accounts) ? p.accounts[0] : null;
		// account
		const account = acc0?.account_info ? {
			name: Array.isArray(acc0.account_info.holder_names) ? acc0.account_info.holder_names.join(', ') : undefined,
			accountId: asString(acc0.account_info.account_id),
			type: asString(acc0.account_info.account_type),
			address: Array.isArray(acc0.account_info.addresses) ? acc0.account_info.addresses[0] : undefined,
			baseCurrency: asString(meta.base_currency)
		} : undefined;
		// statement
		const statement = {
			title: asString(meta.document_title || meta.statement_type || ''),
			period: meta?.period ? `${meta.period.year ?? ''}/${String(meta.period.month ?? '').padStart(2,'0')}` : undefined,
			preparedDate: meta?.prepared_date ? fmtDateYMD(meta.prepared_date) : undefined,
		};
		// referenceRates
		const referenceRates = (()=> {
			const map: Record<string, number> = {};
			try {
				for (const ex of (meta.exchange_rates || [])) {
					const k = asString(ex?.pair);
					const v = toNumber(ex?.rate);
					if (k && Number.isFinite(v)) map[k] = v;
				}
			} catch {}
			return Object.keys(map).length ? map : undefined;
		})();
		// portfolioSummary & overviews
		let portfolioSummary: any[] | undefined = undefined;
		let beginOverview: any = undefined;
		let endOverview: any = undefined;
		try {
			const ps = acc0?.portfolio_summary;
			if (ps?.assets_breakdown) {
				portfolioSummary = ps.assets_breakdown.map((b: any)=> ({ item: asString(b?.asset_class || 'ASSET'), closingHKD: toNumber(b?.market_value_base) }));
			}
			// initial holdings sum
			const init = acc0?.holdings?.initial || [];
			const finl = acc0?.holdings?.final || [];
			const initSum = init.reduce((s: number, h: any)=> s + toNumber(h?.market_value), 0);
			const finSum = finl.reduce((s: number, h: any)=> s + toNumber(h?.market_value), 0);
			beginOverview = {
				totalHKD: initSum,
				breakdown: init.map((h: any)=> ({ item: asString(h?.asset_class || 'ASSET'), totalHKD: toNumber(h?.market_value) }))
			};
			endOverview = {
				totalHKD: finSum,
				breakdown: finl.map((h: any)=> ({ item: asString(h?.asset_class || 'ASSET'), totalHKD: toNumber(h?.market_value) }))
			};
		} catch {}
		// trades
		const rows = [] as any[];
		try {
			for (const tx of (acc0?.transactions || [])) {
				const side = mapActionToSide(tx?.action);
				const instrument = tx?.instrument || {};
				const feesAgg = sumFeesFromRich(tx?.fees || {});
				// delta：卖为正，买为负，净额 = 磅价金额 +/- 费用
				const gross = toNumber(tx?.gross_amount);
				const isBuy = /BUY/i.test(String(tx?.action || ''));
				const signed = isBuy ? -Math.abs(gross) : Math.abs(gross);
				const delta = signed - feesAgg.subtotal;
				rows.push({
					side,
					code: asString(instrument?.symbol || instrument?.option?.contract_symbol || ''),
					name: asString(instrument?.name || ''),
					market: asString(instrument?.exchange || instrument?.market || ''),
					currency: asString(instrument?.currency || meta?.base_currency || ''),
					datetime: fmtDateTime(tx?.trade_datetime?.iso) || asString(tx?.trade_datetime?.raw),
					settleDate: fmtDateYMD(tx?.settlement_date?.iso) || asString(tx?.settlement_date?.raw),
					qty: toNumber(tx?.quantity),
					price: toNumber(tx?.price),
					amount: gross,
					delta,
					fees: { commission: feesAgg.commission, platform: feesAgg.platform, settlement: feesAgg.settlement, activity: feesAgg.activity, audit: feesAgg.audit },
					subtotal: feesAgg.subtotal,
					assetClass: asString(instrument?.asset_class || instrument?.instrument_type || ''),
					instrumentType: asString(instrument?.instrument_type || instrument?.asset_class || ''),
				});
			}
		} catch {}
		const trades = { rows, totals: acc0?.totals };
		// fundsFlow
		let fundsFlow: any = undefined;
		try {
			const flows = acc0?.cash_flows || [];
			const rowsFF = flows.map((f: any)=> ({
				date: fmtDateYMD(f?.date?.iso) || asString(f?.date?.raw),
				direction: (String(f?.direction || '').toUpperCase() === 'IN') ? '增加' : '減少',
				type: asString(f?.type || f?.note || 'OTHER'),
				currency: asString(f?.currency || meta?.base_currency || ''),
				amount: toNumber(f?.amount)
			}));
			fundsFlow = rowsFF.length ? { rows: rowsFF } : undefined;
		} catch {}
		return { account, portfolioSummary, referenceRates, statement, beginOverview, trades, fundsFlow, endOverview } as ConvertResponse;
	} catch { return null; }
}

function normalizeOptionCode(raw: string): string {
	try {
		let s = String(raw || '').toUpperCase();
		s = s.replace(/\s+/g, ''); // remove all spaces
		s = s.replace(/Ｃ/g,'C').replace(/Ｐ/g,'P');
		return s;
	} catch { return String(raw || ''); }
}

function normalizeConvertResponse(p: any): ConvertResponse {
	// 尝试从通用富结构转换
	const rich = fromRichSchema(p);
	if (rich) return rich;

	// 兼容 NextFlow 返回 CSV/表格样式（Date, Time, Symbol, Quantity, Price, Side, Option, Commission, TransFee, ECNFee）
	function mapCsvRows(rowsIn: any[]): ConvertResponse | null {
		try {
			const rows = [] as any[];
			for (const r of rowsIn) {
				const hasAll = (r.Date || r.date) && (r.Time || r.time) && (r.Symbol || r.symbol) && (r.Quantity != null || r.qty != null) && (r.Price != null || r.price != null) && (r.Side || r.side);
				if (!hasAll) continue;
				const dateStr = asString(r.Date || r.date);
				const timeStr = asString(r.Time || r.time || '00:00:00');
				const symbol = asString(r.Symbol || r.symbol);
				const sideRaw = asString(r.Side || r.side);
				const option = asString(r.Option || r.option || '');
				const qtyRaw = toNumber(r.Quantity ?? r.qty);
				const price = toNumber(r.Price ?? r.price);
				const commission = toNumber(r.Commission ?? r.commission);
				const transFee = toNumber(r.TransFee ?? r.transactionFee ?? r.trans_fee);
				const ecnFee = toNumber(r.ECNFee ?? r.ecnFee ?? r.ecn_fee);
				const isBuy = /buy/i.test(sideRaw);
				const isOption = !!option;
				const multiplier = isOption ? 100 : 1;
				const qty = Math.abs(qtyRaw);
				const gross = price * qty * multiplier;
				const subtotal = commission + transFee + ecnFee;
				const signed = isBuy ? -Math.abs(gross) : Math.abs(gross);
				const delta = signed - subtotal;
				const codeNorm = isOption ? normalizeOptionCode(option) : symbol.trim().toUpperCase();
				rows.push({
					side: sideRaw,
					code: codeNorm,
					name: option || symbol,
					market: 'US',
					currency: 'USD',
					datetime: `${dateStr.replace(/-/g,'/')}${timeStr ? ' ' + timeStr : ''}`,
					settleDate: asString(dateStr).replace(/-/g,'/'),
					qty,
					price,
					amount: gross,
					delta,
					fees: { commission, platform: 0, settlement: transFee + ecnFee, activity: 0, audit: 0 },
					subtotal,
					assetClass: isOption ? 'OPTION' : 'EQUITY',
					instrumentType: isOption ? 'OPTION' : 'EQUITY',
				});
			}
			return { trades: { rows } } as any;
		} catch { return null; }
	}

	const csvArrays: any[] = Array.isArray(p) ? p : (Array.isArray(p?.rows) ? p.rows : (Array.isArray(p?.data) ? p.data : []));
	if (csvArrays && csvArrays.length && (csvArrays[0]?.Date != null || csvArrays[0]?.date != null || csvArrays[0]?.Symbol != null || csvArrays[0]?.symbol != null)) {
		const mapped = mapCsvRows(csvArrays);
		if (mapped) return mapped;
	}

	// 回退：按简易结构标准化
	const tradesRows = Array.isArray(p?.trades?.rows) ? p.trades.rows.map((r: any)=> normalizeTradeRow(r)) : [];
	const fundsRows = Array.isArray(p?.fundsFlow?.rows) ? p.fundsFlow.rows.map((r: any)=> ({
		date: asString(r?.date), direction: normalizeDirection(r?.direction), type: asString(r?.type), currency: asString(r?.currency), amount: toNumber(r?.amount)
	})) : [];
	return {
		account: p?.account,
		portfolioSummary: Array.isArray(p?.portfolioSummary) ? p.portfolioSummary : undefined,
		referenceRates: p?.referenceRates || undefined,
		statement: p?.statement || undefined,
		beginOverview: p?.beginOverview || undefined,
		trades: { rows: tradesRows, totals: p?.trades?.totals },
		fundsFlow: fundsRows.length ? { rows: fundsRows } : undefined,
		endOverview: p?.endOverview || undefined,
	};
}

async function ensurePublicUrlForPdf(file: Blob, filename: string): Promise<string> {
	if (!isMinioEnabled()) throw new Error('MinIO is not configured for external file_url access');
	const ab = await (file as Blob).arrayBuffer();
	const buf = Buffer.from(ab as any);
	const safe = sanitizeFilename(filename || 'upload.pdf');
	const objectPath = `uploads/trading/${Date.now()}-${Math.random().toString(36).slice(2,8)}/${safe}`;
	const res = await uploadBuffer(objectPath, buf, 'application/pdf');
	return res.publicUrl; // 需确保外网可访问
}

function buildNextFlowPayload(fileUrl: string, fileName: string) {
	const systemText = `你是经纪对账单解析器。请严格将输入PDF中的交易记录解析为如下「CSV 纯文本」固定表头与行，禁止输出 JSON 或 Markdown：\n\nDate,Time,Symbol,Quantity,Price,Side,Option,Commission,TransFee,ECNFee\n<逐行输出数据>`;
	const userText = `要求：\n- 严格输出 CSV 纯文本，不要 JSON、不要 Markdown、不要代码块标记。\n- 第一行必须是表头：Date,Time,Symbol,Quantity,Price,Side,Option,Commission,TransFee,ECNFee。\n- 每行对应一笔成交；价格与手续费为数字；Side 为 Buy 或 Sell；期权合约放在 Option 字段（如 NVDA240510 870.0C），股票则留空。\n- 仅输出 CSV 内容，除此以外不要任何额外文字。`;
	return {
		chatId: `trading-import-${Math.random().toString(36).slice(2, 8)}`,
		stream: false,
		messages: [
			{ role: 'system', content: [{ type: 'text', text: systemText }] },
			{ role: 'user', content: [ { type: 'file_url', name: fileName, url: fileUrl }, { type: 'text', text: userText } ] }
		]
	};
}

function parseCsvTextToRows(csv: string): any[] {
	try {
		const headerRe = /(\n|^)\s*Date\s*,\s*Time\s*,\s*Symbol\s*,\s*Quantity\s*,\s*Price\s*,\s*Side\s*,\s*Option\s*,\s*Commission\s*,\s*TransFee\s*,\s*ECNFee\s*(\r?\n|$)/i;
		const m = csv.match(headerRe);
		if (!m) return [];
		const start = m.index ?? 0;
		const body = csv.slice(start).trim();
		const lines = body.split(/\r?\n/).filter(l=> l.trim().length>0);
		if (!lines.length) return [];
		// drop header
		lines.shift();
		const parseLine = (line: string) => line.split(',').map(v=> v.trim().replace(/^"|"$/g,''));
		const rows = [] as any[];
		for (const line of lines) {
			const [Date, Time, Symbol, Quantity, Price, Side, Option, Commission, TransFee, ECNFee] = parseLine(line);
			rows.push({ Date, Time, Symbol, Quantity, Price, Side, Option, Commission, TransFee, ECNFee });
		}
		return rows;
	} catch { return []; }
}

async function callNextFlowAndGetConvertResponse(fileUrl: string, fileName: string, timeoutMs: number): Promise<ConvertResponse> {
	if (!NEXTFLOW_API_KEY) throw new Error('NEXTFLOW_API_KEY is not configured');
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const payload = buildNextFlowPayload(fileUrl, fileName);
		const res = await fetch(NEXTFLOW_API_URL, {
			method: 'POST',
			headers: { 'Authorization': `Bearer ${NEXTFLOW_API_KEY}`, 'Content-Type': 'application/json' },
			body: JSON.stringify(payload),
			signal: controller.signal,
		});
		const text = await res.text();
		if (!res.ok) throw new Error(`NEXTFLOW_${res.status}: ${text.slice(0, 500)}`);
		let content = '' as any;
		try {
			const j = JSON.parse(text);
			content = j?.choices?.[0]?.message?.content ?? j?.data ?? j?.result ?? j?.markdown ?? j;
		} catch { content = text; }
		let contentStr = typeof content === 'string' ? content : JSON.stringify(content);
		// 优先检测 CSV 头并解析
		if (/(\n|^)\s*Date\s*,\s*Time\s*,\s*Symbol\s*,\s*Quantity\s*,\s*Price\s*,\s*Side\s*,\s*Option\s*,\s*Commission\s*,\s*TransFee\s*,\s*ECNFee\s*(\r?\n|$)/i.test(contentStr)) {
			const rows = parseCsvTextToRows(contentStr);
			if (rows.length) return normalizeConvertResponse({ rows });
		}
		// 兼容历史 JSON 返回
		let jsonStr = contentStr;
		const match = jsonStr.match(/```(?:json)?\n([\s\S]*?)\n```/i);
		if (match && match[1]) jsonStr = match[1];
		const firstBrace = jsonStr.indexOf('{');
		const lastBrace = jsonStr.lastIndexOf('}');
		if (firstBrace >= 0 && lastBrace > firstBrace) jsonStr = jsonStr.slice(firstBrace, lastBrace + 1);
		jsonStr = sanitizeJsonText(jsonStr);
		jsonStr = evaluatePlusMinusExpressions(jsonStr);
		const parsed = JSON.parse(jsonStr);
		return normalizeConvertResponse(parsed);
	} finally {
		clearTimeout(timeout);
	}
}

export async function POST(req: NextRequest) {
	const reqId = Math.random().toString(36).slice(2, 8);
	try {
		const userId = await requireUserId(req);
		await connectDB();

		const isSync = (() => {
			try { return ['1','true','yes'].includes(String(req.nextUrl.searchParams.get('sync') || '').toLowerCase()); } catch { return false; }
		})();

		const form = await req.formData();
		const file = form.get('file');
		if (!file || !(file instanceof Blob)) {
			return NextResponse.json({ success: false, error: '缺少文件字段 file', reqId }, { status: 400 });
		}
		const filename = (file as any).name || 'upload.pdf';
		const size = Number((file as any).size || 0);

		// 先创建 processing 记录
		const importId = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
		await (TradingImport as any).create({ userId, importId, filename, size, status: 'processing' });

		// 预先上传 PDF 获取外网可访问的 URL
		let publicUrl = '';
		try {
			publicUrl = await ensurePublicUrlForPdf(file as Blob, filename);
		} catch (e: any) {
			await (TradingImport as any).updateOne({ userId, importId }, { $set: { status: 'failed', error: `STORAGE: ${String(e?.message || e).slice(0,200)}` } });
			return NextResponse.json({ success: false, error: '文件存储失败', reqId, importId }, { status: 500 });
		}

		// 同步模式：直接等待 NextFlow 解析并返回
		if (isSync) {
			try {
				const payload = await callNextFlowAndGetConvertResponse(publicUrl, filename, SYNC_TIMEOUT_MS);
				const analysis = analyzeStatement(payload);
				await (TradingImport as any).updateOne({ userId, importId }, { $set: {
					status: 'succeeded', filename, size,
					account: payload.account, statement: payload.statement,
					portfolioSummary: payload.portfolioSummary, fundsFlow: payload.fundsFlow,
					totalsByCcy: payload?.endOverview?.totalsByCcy ?? payload?.beginOverview?.totalsByCcy,
					payload, analysis, stats: analysis.stats,
				} });

				// 在后台生成 AI 点评（忽略异常）
				(async () => {
					try {
						const brief = [`成交条数: ${payload?.trades?.rows?.length || 0}`, `已平仓笔数: ${analysis?.stats?.totalTrades || 0}`, `胜率: ${typeof analysis?.stats?.winRate==='number' ? (analysis.stats.winRate*100).toFixed(1)+'%' : '-'}`, `净盈亏(USD): ${typeof analysis?.stats?.pnlUSD==='number' ? analysis.stats.pnlUSD.toFixed(2) : '-'}`].join(' / ');
						const prompt = `请基于以下交易摘要给出简洁AI点评（中文、要点式）：${brief}`;
						const content = await runLLMPlain(prompt);
						await (TradingImport as any).updateOne({ userId, importId }, { $set: { aiReview: { content, createdAt: new Date() } } });
					} catch {}
				})();

				return NextResponse.json({ success: true, reqId, queued: false, importId, filename, size, account: payload.account, statement: payload.statement, portfolioSummary: payload.portfolioSummary, fundsFlow: payload.fundsFlow, totalsByCcy: payload?.endOverview?.totalsByCcy ?? payload?.beginOverview?.totalsByCcy, payload, analysis, stats: analysis.stats });
			} catch (err: any) {
				const isAbort = err?.name === 'AbortError';
				const errorMsg = isAbort ? 'TIMEOUT' : String(err?.message || err);
				if (isAbort) {
					// 超时则保持 processing，并转入后台继续处理，返回 queued 供前端轮询
					await (TradingImport as any).updateOne({ userId, importId }, { $set: { status: 'processing', error: undefined } });
					(async () => {
						try {
							const payload = await callNextFlowAndGetConvertResponse(publicUrl, filename, TIMEOUT_MS);
							const result = analyzeStatement(payload);
							await (TradingImport as any).updateOne({ userId, importId }, { $set: {
								status: 'succeeded', filename, size,
								account: payload.account, statement: payload.statement,
								portfolioSummary: payload.portfolioSummary, fundsFlow: payload.fundsFlow,
								totalsByCcy: payload?.endOverview?.totalsByCcy ?? payload?.beginOverview?.totalsByCcy,
								payload, analysis: result, stats: result.stats,
							} });

							try {
								const brief = [`成交条数: ${payload?.trades?.rows?.length || 0}`, `已平仓笔数: ${result?.stats?.totalTrades || 0}`, `胜率: ${typeof result?.stats?.winRate==='number' ? (result.stats.winRate*100).toFixed(1)+'%' : '-'}`, `净盈亏(USD): ${typeof result?.stats?.pnlUSD==='number' ? result.stats.pnlUSD.toFixed(2) : '-'}`].join(' / ');
								const prompt = `请基于以下交易摘要给出简洁AI点评（中文、要点式）：${brief}`;
								const content = await runLLMPlain(prompt);
								await (TradingImport as any).updateOne({ userId, importId }, { $set: { aiReview: { content, createdAt: new Date() } } });
							} catch {}
						} catch {}
					})();
					return NextResponse.json({ success: true, reqId, importId, queued: true }, { status: 202 });
				}
				await (TradingImport as any).updateOne({ userId, importId }, { $set: { status: 'failed', error: errorMsg } });
				return NextResponse.json({ success: false, error: errorMsg, reqId, importId }, { status: 500 });
			}
		}

		// 异步执行解析（不阻塞用户离开页面）
		(async () => {
			try {
				const payload = await callNextFlowAndGetConvertResponse(publicUrl, filename, TIMEOUT_MS);
				const result = analyzeStatement(payload);
				await (TradingImport as any).updateOne({ userId, importId }, { $set: {
					status: 'succeeded', filename, size,
					account: payload.account, statement: payload.statement,
					portfolioSummary: payload.portfolioSummary, fundsFlow: payload.fundsFlow,
					totalsByCcy: payload?.endOverview?.totalsByCcy ?? payload?.beginOverview?.totalsByCcy,
					payload, analysis: result, stats: result.stats,
				} });

				// 自动生成 AI 点评并落库（忽略异常）
				try {
					const brief = [`成交条数: ${payload?.trades?.rows?.length || 0}`, `已平仓笔数: ${result?.stats?.totalTrades || 0}`, `胜率: ${typeof result?.stats?.winRate==='number' ? (result.stats.winRate*100).toFixed(1)+'%' : '-'}`, `净盈亏(USD): ${typeof result?.stats?.pnlUSD==='number' ? result.stats.pnlUSD.toFixed(2) : '-'}`].join(' / ');
					const prompt = `请基于以下交易摘要给出简洁AI点评（中文、要点式）：${brief}`;
					const content = await runLLMPlain(prompt);
					await (TradingImport as any).updateOne({ userId, importId }, { $set: { aiReview: { content, createdAt: new Date() } } });
				} catch {}
			} catch (err: any) {
				const isAbort = err?.name === 'AbortError';
				await (TradingImport as any).updateOne({ userId, importId }, { $set: { status: 'failed', error: isAbort ? 'TIMEOUT' : String(err?.message || err) } });
			}
		})();

		return NextResponse.json({ success: true, reqId, importId, queued: true });
	} catch (e: any) {
		const isAbort = e?.name === 'AbortError';
		const msg = String(e?.message || e);
		if (msg === 'Unauthorized') {
			return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
		}
		return NextResponse.json({ success: false, error: isAbort ? '請求超時' : msg }, { status: 500 });
	}
} 