import { NextRequest, NextResponse } from 'next/server';

const BASE = process.env.HK_API_BASE || 'http://47.237.162.225:8000';

function normSymbol(input?: string | null): { hk: string; num: string } {
  const s = String(input || '').trim().toUpperCase();
  const m = s.match(/(\d{1,5})/);
  const num = m ? String(parseInt(m[1], 10)) : s;
  const hk = m ? `${num}.HK` : s;
  return { hk, num };
}

async function fetchWithRetry(url: string, max = 1, timeoutMs = 5000) {
  let lastErr: any;
  for (let i = 0; i <= max; i++) {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
      clearTimeout(t);
      if (res.ok) return res;
      const txt = await res.text().catch(() => '');
      lastErr = new Error(`Upstream ${res.status}: ${txt?.slice(0,200)}`);
    } catch (e) {
      lastErr = e;
    } finally {
      clearTimeout(t);
    }
    await new Promise(r => setTimeout(r, 400 * (i + 1)));
  }
  throw lastErr || new Error('Upstream error');
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const rawSymbol = sp.get('symbol') || '';
    const { hk, num } = normSymbol(rawSymbol);
    const rangeParam = (sp.get('range') || '').toLowerCase() || '1y';
    const intervalIn = (sp.get('interval') || '').toLowerCase();

    function rangeToDays(r: string): number {
      switch (r) {
        case '1m': return 30;
        case '3m': return 90;
        case '6m': return 180;
        case '1y': return 365;
        case '2y': return 730;
        case '5y': return 365 * 5;
        case '10y': return 365 * 10;
        default: return 365;
      }
    }
    function normalizeInterval(inp: string | undefined, r: string): '1d'|'1wk'|'1mo' {
      if (inp === '1d' || inp === '1wk' || inp === '1mo') return inp;
      const days = rangeToDays(r);
      if (days <= 180) return '1d';
      if (days <= 365 * 3) return '1wk';
      return '1mo';
    }
    const interval = normalizeInterval(intervalIn, rangeParam);

    const startParam = sp.get('start') || sp.get('from') || '';
    const endParam = sp.get('end') || sp.get('to') || '';
    const endDate = endParam || new Date().toISOString().slice(0, 10);
    const defaultStart = new Date(Date.now() - rangeToDays(rangeParam) * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const startDate = startParam || defaultStart;

    const qs = new URLSearchParams();
    if (num) qs.set('symbol', num); // 上游多为数字代码
    if (interval) qs.set('interval', interval);
    qs.set('start', startDate);
    qs.set('end', endDate);
    qs.set('range', rangeParam);

    // 并行竞速：/bars、/kline、/chart
    const urls = [`${BASE}/bars?${qs.toString()}`, `${BASE}/kline?${qs.toString()}`, `${BASE}/chart?${qs.toString()}`];
    try {
      const res = await Promise.any(urls.map(u => fetchWithRetry(u, 0, 5000)));
      const data = await res.json();
      return NextResponse.json({ success: true, data, source: (res as any).url });
    } catch (e) {
      // fall through to final fallback
      console.error('[hk/bars] all upstream race failed:', e);
    }

    // 最终回退：统一 upstream/prices/range
    try {
      const origin = req.nextUrl.origin;
      const u = `${origin}/api/innox/upstream/prices/range?symbol=${encodeURIComponent(num)}&range=${encodeURIComponent(rangeParam)}&interval=${encodeURIComponent(interval)}&include_meta=true`;
      const r2 = await fetch(u, { headers: { accept: 'application/json' } });
      const j2 = await r2.json().catch(()=>null);
      if (r2.ok && j2?.success && j2?.data?.candles) {
        const series = (j2.data.candles || []).map((c: any) => ({
          time: c.time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume
        }));
        return NextResponse.json({ success: true, data: { data: series, meta: j2?.data?.meta }, source: 'upstream/prices/range' });
      }
    } catch (e) {
      return NextResponse.json({ success: false, error: String(e || 'Upstream not available') }, { status: 502 });
    }

    return NextResponse.json({ success: false, error: 'Upstream not available' }, { status: 502 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
} 