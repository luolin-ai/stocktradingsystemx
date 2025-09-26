export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/../backend/common/database';
import { AIDCF } from '@/../backend/models/AIDCF';
import { getAuth } from '@/lib/auth';

const NEXTFLOW_API_URL = process.env.NEXTFLOW_API_URL || '';
const NEXTFLOW_API_DCFKEY = process.env.NEXTFLOW_API_DCFKEY || '';

async function getUserIdOptional(req: NextRequest): Promise<string | null> {
  try {
    const auth = await getAuth();
    const session = await auth.api.getSession({ headers: req.headers as any });
    return session?.user?.id ? String(session.user.id) : null;
  } catch { return null; }
}

function normalizeHkDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (digits.length === 5 && digits.startsWith('0')) {
    return digits.slice(1); // 只去掉最左侧一个0
  }
  if (digits.length > 4) {
    return digits.slice(-4); // 取末4位
  }
  return digits.padStart(4, '0'); // 左补零至4位
}

function normalizeSymbol(input: string): string {
  let s = String(input || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!s) return s;
  const hkSuffix = /(:HK|\.HK)$/i;
  const hkPrefix = /^HK(\d+)$/i;
  if (hkSuffix.test(s)) {
    const head = s.replace(hkSuffix, '');
    const d = normalizeHkDigits(head);
    return `${d}:HK`;
  }
  const mHK = s.match(hkPrefix);
  if (mHK) {
    const d = normalizeHkDigits(mHK[1] || '');
    return `${d}:HK`;
  }
  if (/^\d{1,6}$/.test(s)) {
    const d = normalizeHkDigits(s);
    return `${d}:HK`;
  }
  if (/\.US$/i.test(s)) return s.replace(/\.US$/i, ':US');
  if (/\.SZ$/i.test(s)) return s.replace(/\.SZ$/i, ':SZ');
  if (/\.SH$/i.test(s)) return s.replace(/\.SH$/i, ':SH');
  return s;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = normalizeSymbol(String(searchParams.get('symbol') || ''));
    const lang = 'zh-Hant-HK';
    if (!symbol) return NextResponse.json({ success: false, error: '缺少 symbol' }, { status: 400 });
    await connectDB();
    const doc: any = await (AIDCF as any).findOne({ symbol, lang }).lean();
    if (!doc?.markdown) return NextResponse.json({ success: false, error: 'not_found', symbol, lang }, { status: 404 });
    return NextResponse.json({ success: true, markdown: String(doc.markdown || ''), symbol, lang, cached: true, createdAt: doc.createdAt, updatedAt: doc.updatedAt });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { symbol = '', name = '', force = false } = body || {};
    const lang = 'zh-Hant-HK';
    if (!NEXTFLOW_API_URL) return NextResponse.json({ success: false, error: 'NEXTFLOW_API_URL not configured' }, { status: 500 });
    if (!NEXTFLOW_API_DCFKEY) return NextResponse.json({ success: false, error: 'NEXTFLOW_API_DCFKEY not configured' }, { status: 500 });

    const normSymbol = normalizeSymbol(String(symbol || ''));
    const displayName = String(name || '').trim();
    const endpoint = NEXTFLOW_API_URL.trim();

    try {
      await connectDB();
      if (!force && normSymbol) {
        const cached: any = await (AIDCF as any).findOne({ symbol: normSymbol, lang }).lean();
        if (cached?.markdown) return NextResponse.json({ success: true, stored: true, cached: true, symbol: normSymbol, lang });
      }
    } catch {}

    // 若 force，先刪除舊記錄，確保“清空後再生成”
    if (force && normSymbol) {
      try { await connectDB(); await (AIDCF as any).deleteOne({ symbol: normSymbol, lang }); } catch {}
    }

    const systemContent = [
      '你是企業估值專家，請基於公開財報與合理假設構建 DCF（自由現金流折現）估值模型並解釋過程。',
      '輸出：Markdown，包含：假設與參數、自由現金流推演、折現率、終值、估值區間、敏感性分析（表格）、關鍵風險。',
      '規範：披露關鍵資料及來源，避免杜撰；如資料不足，明確指出並給出替代估算策略。'
    ].join('\n');
    const namePart = displayName ? `（${displayName}）` : '';
    const userContent = `請針對股票代碼「${normSymbol}」${namePart}生成 DCF 估值分析：\n- 彙總近 3-5 年關鍵財務（收入、毛利、營業利潤、CAPEX、稅率、淨營運資本變動）\n- 合理推演未來 5-10 年自由現金流並折現，給出估值區間\n- 敏感性分析：折現率、終值增長率、利潤率假設（表格）\n- 給出結論與風險點；語言：${lang}`;

    const payload = {
      chatId: `innox_dcf_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,
      stream: false,
      detail: true,
      variables: { uid: 'innox-web', groupId: 'web', userName: 'innox-user', platform: 'web', customTitle: `AI DCF ${normSymbol}${displayName ? ' ' + displayName : ''}`.trim(), symbol: normSymbol, name: displayName, locale: lang },
      messages: [ { role: 'system', content: systemContent }, { role: 'user', content: userContent } ],
      retainDatasetCite: false,
      metadata: { source: 'innox-web', page: 'charting/dcf' },
    } as any;

    const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/plain, */*', 'Authorization': `Bearer ${NEXTFLOW_API_DCFKEY}` }, body: JSON.stringify(payload) } as any);

    const ct = r.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      const rawText = await r.text();
      if (!r.ok) return NextResponse.json({ success: false, error: `upstream ${r.status} ${r.statusText}`, detail: rawText.slice(0, 1000) }, { status: 502 });
      try {
        await connectDB();
        const uid = await getUserIdOptional(req);
        const writeRes = await (AIDCF as any).updateOne({ symbol: normSymbol, lang }, { $set: { markdown: rawText, shared: true, createdBy: uid || undefined } }, { upsert: true });
        if (!writeRes || (writeRes.acknowledged !== true)) {
          return NextResponse.json({ success: false, error: 'db_write_failed' }, { status: 500 });
        }
      } catch (e: any) {
        return NextResponse.json({ success: false, error: 'db_write_failed', detail: String(e?.message || e) }, { status: 500 });
      }
      return NextResponse.json({ success: true, stored: true, cached: false, symbol: normSymbol, lang });
    }

    const j = await r.json().catch(() => ({}));
    if (!r.ok) return NextResponse.json({ success: false, error: `upstream ${r.status} ${r.statusText}`, detail: j }, { status: 502 });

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
    if (!markdown) markdown = '解析返回內容失敗。';

    try {
      await connectDB();
      const uid = await getUserIdOptional(req);
      const writeRes = await (AIDCF as any).updateOne({ symbol: normSymbol, lang }, { $set: { markdown, shared: true, createdBy: uid || undefined } }, { upsert: true });
      if (!writeRes || (writeRes.acknowledged !== true)) {
        return NextResponse.json({ success: false, error: 'db_write_failed' }, { status: 500 });
      }
    } catch (e: any) {
      return NextResponse.json({ success: false, error: 'db_write_failed', detail: String(e?.message || e) }, { status: 500 });
    }

    return NextResponse.json({ success: true, stored: true, cached: false, symbol: normSymbol, lang });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
} 