import { NextRequest, NextResponse } from 'next/server';

const SOURCE = 'https://finance.pae.baidu.com/sapi/v1/marketquote?bizType=marketStatus&finClientType=pc';

let cache: { ts: number; payload: any } | null = null;
const TTL_MS = 60_000;

export async function GET(_req: NextRequest) {
  try {
    const now = Date.now();
    if (cache && now - cache.ts < TTL_MS) {
      return NextResponse.json({ success: true, data: cache.payload, cached: true });
    }
    const r = await fetch(SOURCE, { headers: { accept: 'application/json' } });
    if (!r.ok) {
      const txt = await r.text();
      return NextResponse.json({ success: false, error: '上游錯誤', details: txt }, { status: 502 });
    }
    const raw = await r.json();
    const idx = raw?.Result?.index || {};
    const stocks = raw?.Result?.stock || {};

    function pick(mkt: any) {
      return {
        market: mkt?.market,
        marketDate: mkt?.marketDate,
        marketName: mkt?.marketName,
        tradeStatus: mkt?.tradeStatus,
        tradeStatusCN: mkt?.tradeStatusCN,
      };
    }

    const payload = {
      asOf: new Date().toISOString(),
      index: {
        ab: pick(idx?.ab || {}),
        hk: pick(idx?.hk || {}),
        us: pick(idx?.us || {}),
      },
      stock: {
        ab: pick(stocks?.ab || {}),
        hk: pick(stocks?.hk || {}),
        us: pick(stocks?.us || {}),
      },
    };

    cache = { ts: now, payload };
    return NextResponse.json({ success: true, data: payload, cached: false });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: '服務器錯誤' }, { status: 500 });
  }
} 