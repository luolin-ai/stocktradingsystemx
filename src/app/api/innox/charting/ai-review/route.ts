import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '../../../../../../backend/common/database';
import { AIReview } from '../../../../../../backend/models/AIReview';
import { getAuth } from '../../../../../lib/auth';

const NEXTFLOW_API_URL = process.env.NEXTFLOW_API_URL || '';
// 专属 Key：仅使用 NEXTFLOW_AGENTSREVIEW_KEY，不回退
const NEXTFLOW_AGENTS_KEY = process.env.NEXTFLOW_AGENTSREVIEW_KEY || '';

async function getUserIdOptional(req: NextRequest): Promise<string | null> {
  try {
    const auth = await getAuth();
    const session = await auth.api.getSession({ headers: req.headers as any });
    return session?.user?.id ? String(session.user.id) : null;
  } catch { return null; }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { symbol = '', name = '', prompt = '', lang = 'zh-Hant-HK', force = false } = body || {};
    if (!NEXTFLOW_API_URL) {
      return NextResponse.json({ success: false, error: 'NEXTFLOW_API_URL not configured' }, { status: 500 });
    }
    if (!NEXTFLOW_AGENTS_KEY) {
      return NextResponse.json({ success: false, error: 'NEXTFLOW_AGENTSREVIEW_KEY not configured' }, { status: 500 });
    }

    const normSymbol = String(symbol || '').toUpperCase().replace(/\s+/g, '');
    const displayName = String(name || '').trim();
    const endpoint = NEXTFLOW_API_URL.trim();

    // 1) 先查缓存（全局共享），除非 force=true
    try {
      await connectDB();
      if (!force && normSymbol) {
        const cached: any = await (AIReview as any).findOne({ symbol: normSymbol, lang }).lean();
        if (cached?.markdown) {
          return NextResponse.json({ success: true, markdown: cached.markdown, cached: true, symbol: normSymbol, lang });
        }
      }
    } catch {}

    // 工具引导（system）
    const systemContent = [
      '你是投資研究助理。可使用上游已註冊的工具完成檢索/數據獲取與計算，然後輸出最終 Markdown 報告。',
      '可用工具（名稱僅供選擇，不要杜撰新工具）：',
      '- tavily_search / tavily_extract / tavily_crawl / tavily_map：通用網頁檢索與抽取；',
      '- xinsearchUsStocks：美股新聞/公告搜索（傳入關鍵詞或股票代碼）；',
      '- getFundamentalsData / getFundamentalsIsData：獲取公司基本面/損益表等；',
      '- getHistoricalStockPrices：獲取歷史價格（可帶起止日期、頻率）；',
      '- 獲取當前時間：獲取現在的時間戳/日期；',
      '策略：先獲取最近 3-5 年關鍵財務與價格序列，再結合高質量新聞/研報摘要，最後給出結論與風險。必要時請多次調用工具。',
      '輸出規範：只輸出 Markdown，包含：',
      '1) 主題概述；2) 核心觀點（要點列表）；3) 關鍵數據與依據（表格，含來源）；4) 估值與結論；5) 主要風險；6) 參考資料（列出網址）。',
      '語言：維持繁體中文（zh-Hant）。除非有特別要求，避免輸出程式碼區塊標記（```json 等）。',
    ].join('\n');

    const namePart = displayName ? `（${displayName}）` : '';
    const userContent = (prompt && String(prompt).trim().length > 0)
      ? prompt
      : `請基於股票代碼「${normSymbol || '0700:HK'}」${namePart}生成投資價值的綜合評價分析：\n- 先使用可用工具獲取最近 3-5 年的歷史價格與核心財務（收入/淨利/ROE/估值倍數等）；\n- 檢索近期重要新聞/公告，給出簡要摘要和影響判斷；\n- 最終以 Markdown 完整輸出，包含「核心觀點 / 關鍵數據與依據(表格) / 估值結論與建議 / 主要風險 / 參考資料」。\n若工具暫不可用，請清晰說明缺失並仍給出可用的分析。語言：${lang}`;

    const chatId = `innox_ai_review_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const upstreamPayload = {
      chatId,
      stream: false,
      detail: true,
      variables: { uid: 'innox-web', groupId: 'web', userName: 'innox-user', platform: 'web', customTitle: `AI Review ${normSymbol}${displayName ? ' ' + displayName : ''}`.trim(), symbol: normSymbol, name: displayName, locale: lang },
      messages: [ { role: 'system', content: systemContent }, { role: 'user', content: userContent } ],
      retainDatasetCite: false,
      metadata: { source: 'innox-web', page: 'charting/ai' },
    } as any;

    const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/plain, */*', 'Authorization': `Bearer ${NEXTFLOW_AGENTS_KEY}` }, body: JSON.stringify(upstreamPayload) } as any);

    const ct = r.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      const rawText = await r.text();
      if (!r.ok) return NextResponse.json({ success: false, error: `upstream ${r.status} ${r.statusText}`, detail: rawText.slice(0, 1000), url: endpoint }, { status: 502 });
      // 入库
      try { await connectDB(); const uid = await getUserIdOptional(req); await (AIReview as any).updateOne({ symbol: normSymbol, lang }, { $set: { markdown: rawText, shared: true, createdBy: uid || undefined } }, { upsert: true }); } catch {}
      return NextResponse.json({ success: true, markdown: rawText, cached: false, symbol: normSymbol, lang });
    }

    const j = await r.json().catch(() => ({}));
    if (!r.ok) return NextResponse.json({ success: false, error: `upstream ${r.status} ${r.statusText}`, detail: j, url: endpoint }, { status: 502 });

    const pickText = (val: any): string => {
      try {
        if (val == null) return '';
        if (typeof val === 'string') return val;
        if (Array.isArray(val)) { const parts = val.map((x) => pickText(x)).filter(Boolean); return parts.length ? parts[parts.length - 1] : ''; }
        if (typeof val === 'object') {
          const textField = (val as any).text;
          if (typeof textField === 'string') return textField as string;
          if (textField && typeof textField === 'object' && typeof textField.content === 'string') return textField.content as string;
          if (typeof (val as any).markdown === 'string') return (val as any).markdown as string;
          if (typeof (val as any).content === 'string') return (val as any).content as string;
          if ((val as any).content != null) return pickText((val as any).content);
          if ((val as any).data != null) return pickText((val as any).data);
          return '';
        }
        return String(val);
      } catch { return ''; }
    };

    const candidates = [ j?.choices?.[0]?.message?.content, j?.responseData?.choices?.[0]?.message?.content, j?.message?.content, j?.content, j?.result, j?.data?.content, j?.data ];
    let markdown = '';
    for (const c of candidates) { const s = pickText(c); if (s && s.trim()) { markdown = s; break; } }
    if (!markdown) markdown = '解析返回內容失敗。原始響應：\n```json\n' + JSON.stringify(j, null, 2) + '\n```';

    // 2) 入库（全站共享）
    try { await connectDB(); const uid = await getUserIdOptional(req); await (AIReview as any).updateOne({ symbol: normSymbol, lang }, { $set: { markdown, shared: true, createdBy: uid || undefined } }, { upsert: true }); } catch {}

    return NextResponse.json({ success: true, markdown, cached: false, symbol: normSymbol, lang });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
} 