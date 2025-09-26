import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';
import { type ConvertResponse, parseDateTime } from '@/utils/trading/statement-analytics';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const reqId = Math.random().toString(36).slice(2, 8);
  try {
    const userId = await requireUserId(req);
    await connectDB();
    const body = await req.json().catch(() => ({}));
    const symbol = body?.symbol ? String(body.symbol) : undefined;
    const importId = body?.importId ? String(body.importId) : undefined;

    const cond: any = { userId };
    if (importId) cond.importId = importId;
    const docs = await (TradingImport as any).find(cond, { _id: 0, payload: 1 }).lean();

    type Point = { date: string; pnl: number; win: number; code: string };
    const dayMap = new Map<string, Point>();

    for (const d of docs) {
      const pr: ConvertResponse | undefined = d?.payload;
      if (!pr?.trades?.rows?.length) continue;
      for (const r of pr.trades.rows) {
        const code = String((r as any).code || '-');
        if (symbol && code !== symbol) continue;
        const dt = parseDateTime((r as any).datetime);
        const key = `${dt.getFullYear()}-${(dt.getMonth()+1).toString().padStart(2,'0')}-${dt.getDate().toString().padStart(2,'0')}`;
        const pnl = Number((r as any).delta || 0);
        const p = dayMap.get(key) || { date: key, pnl: 0, win: 0, code };
        p.pnl += pnl; if (pnl >= 0) p.win += 1; dayMap.set(key, p);
      }
    }

    // 排序后生成累计权益与回撤
    const days = Array.from(dayMap.values()).sort((a,b)=> a.date.localeCompare(b.date));
    let equity = 0; let peak = 0;
    const seriesEquity: { label: string; value: number }[] = [];
    const seriesDrawdown: { label: string; value: number }[] = [];
    for (const d of days) {
      equity += d.pnl; peak = Math.max(peak, equity);
      const dd = equity - peak; // 负值表示回撤
      seriesEquity.push({ label: d.date, value: Number(equity.toFixed(2)) });
      seriesDrawdown.push({ label: d.date, value: Number(dd.toFixed(2)) });
    }

    // 月度胜率
    const monthMap = new Map<string, { t:number; w:number }>();
    for (const d of days) {
      const ym = d.date.slice(0,7);
      const m = monthMap.get(ym) || { t:0, w:0 };
      m.t += 1; m.w += d.win > 0 ? 1 : 0; monthMap.set(ym, m);
    }
    const seriesWinRateByMonth = Array.from(monthMap.entries()).sort((a,b)=> a[0].localeCompare(b[0])).map(([k,v])=>({ label:k, value: Number(((v.w/(v.t||1))*100).toFixed(1)) }));

    return NextResponse.json({ success: true, reqId, seriesEquity, seriesDrawdown, seriesWinRateByMonth });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const status = msg === 'Unauthorized' ? 401 : 500;
    return NextResponse.json({ success: false, error: msg, reqId }, { status });
  }
} 