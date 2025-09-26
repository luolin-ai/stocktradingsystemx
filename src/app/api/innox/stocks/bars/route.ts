import { NextRequest, NextResponse } from 'next/server';

const BASE = 'https://meiguapi.haiweiai.cn';

function getDateNDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = (searchParams.get('symbol') || '').toLowerCase();
    const begin = searchParams.get('begin_time') || getDateNDaysAgo(365);
    const end = searchParams.get('end_time') || new Date().toISOString().slice(0, 10);
    const period = searchParams.get('period') || 'day';
    const right = searchParams.get('right') || 'br';

    if (!symbol) {
      return NextResponse.json({ success: false, error: '缺少 symbol' }, { status: 400 });
    }

    const url = `${BASE}/get_bars_by_date/?symbol=${encodeURIComponent(symbol)}&begin_time=${encodeURIComponent(
      begin
    )}&end_time=${encodeURIComponent(end)}&period=${encodeURIComponent(period)}&right=${encodeURIComponent(right)}`;

    const r = await fetch(url, { headers: { accept: 'application/json' } });
    if (!r.ok) {
      const txt = await r.text();
      return NextResponse.json({ success: false, error: '上游数据源错误', details: txt }, { status: 502 });
    }
    const data = await r.json();

    const raw = Array.isArray(data?.bars) ? data.bars : [];
    // 过滤无效的OHLC
    const clean = raw.filter((b: any) =>
      b && b.open != null && b.high != null && b.low != null && b.close != null
    );
    // 统一时间与排序
    const sorted = clean
      .map((b: any) => ({
        ts: new Date(b.timestamp || b.time).getTime(),
        open: Number(b.open),
        high: Number(b.high),
        low: Number(b.low),
        close: Number(b.close),
        volume: Number(b.volume || 0),
      }))
      .filter((b: any) => !Number.isNaN(b.ts))
      .sort((a: any, b: any) => a.ts - b.ts);

    // Apex 蜡烛与量能数据
    const candles = sorted.map((b: any) => ({ x: new Date(b.ts), y: [b.open, b.high, b.low, b.close] }));
    const volumes = sorted.map((b: any) => ({ x: new Date(b.ts), y: b.volume }));

    return NextResponse.json({
      success: true,
      data: {
        symbol: data?.symbol || symbol,
        begin,
        end,
        period,
        right,
        candles,
        volumes,
        rawCount: raw.length,
        cleanCount: clean.length,
      },
    });
  } catch (err: any) {
    console.error('stocks/bars error:', err);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
} 