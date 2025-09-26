import { NextRequest, NextResponse } from 'next/server';

const BASE = process.env.HK_API_BASE || 'http://47.237.162.225:8000';

function normSymbol(input?: string | null): string {
  const s = String(input || '').trim().toUpperCase();
  const m = s.match(/(\d{1,5})/);
  if (m) return `${parseInt(m[1], 10)}.HK`;
  const m2 = s.match(/^(0*\d{1,5})(?:\.HK)?$/);
  if (m2) return `${parseInt(m2[1], 10)}.HK`;
  return s;
}

async function fetchWithRetry(url: string, init?: RequestInit, max = 2) {
  let lastErr: any;
  for (let i = 0; i <= max; i++) {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal, headers: { accept: 'application/json', ...(init?.headers || {}) } });
      clearTimeout(t);
      if (!res.ok) throw new Error(`Upstream ${res.status}`);
      return res;
    } catch (e) {
      lastErr = e;
      await new Promise(r => setTimeout(r, 400 * (i + 1)));
    } finally {
      clearTimeout(t);
    }
  }
  throw lastErr || new Error('Upstream error');
}

export async function GET(req: NextRequest) {
  try {
    const spIn = req.nextUrl.searchParams;
    const sp = new URLSearchParams(spIn.toString());
    if (sp.has('symbol')) sp.set('symbol', normSymbol(sp.get('symbol')));
    const url = `${BASE}/financials/summary?${sp.toString()}`;
    const res = await fetchWithRetry(url);
    const data = await res.json();
    return NextResponse.json({ success: true, data });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
} 