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
    const yearFilter = body?.year ? Number(body.year) : undefined;
    const topN = Math.min(50, Math.max(5, Number(body?.top || 20)));

    const docs = await (TradingImport as any).find({ userId }, { _id: 0, payload: 1 }).lean();

    type Row = any;
    const rows: Row[] = [];
    for (const d of docs) {
      const pr: ConvertResponse | undefined = d?.payload;
      if (!pr?.trades?.rows?.length) continue;
      for (const r of pr.trades.rows) {
        const dt = parseDateTime((r as any).datetime);
        if (yearFilter && dt.getFullYear() !== yearFilter) continue;
        (r as any).__dt = dt;
        rows.push(r);
      }
    }

    // 分组统计：按代码、按市场
    const bySymbol = new Map<string, { code: string; market?: string; trades: number; wins: number; losses: number; pnl: number; maxWin: number; maxLoss: number }>();
    const byMarket = new Map<string, { market: string; trades: number; wins: number; losses: number; pnl: number }>();

    // 年度：symbol->year->pnl； 月度：symbol->monthIndex->pnl
    const years = new Set<number>();
    const heatByYear = new Map<string, Map<number, number>>();
    const heatByMonth = new Map<string, number[]>(); // 12 length

    for (const r of rows) {
      const code = String((r as any).code || '-');
      const market = String((r as any).market || '');
      const dt: Date = (r as any).__dt as Date;
      const pnl = Number((r as any).delta || 0);

      const s = bySymbol.get(code) || { code, market, trades: 0, wins: 0, losses: 0, pnl: 0, maxWin: -Infinity, maxLoss: Infinity };
      s.trades += 1; s.pnl += pnl; s.maxWin = Math.max(s.maxWin, pnl); s.maxLoss = Math.min(s.maxLoss, pnl); if (pnl >= 0) s.wins += 1; else s.losses += 1; s.market = market; bySymbol.set(code, s);

      const m = byMarket.get(market) || { market, trades: 0, wins: 0, losses: 0, pnl: 0 };
      m.trades += 1; m.pnl += pnl; if (pnl >= 0) m.wins += 1; else m.losses += 1; byMarket.set(market, m);

      years.add(dt.getFullYear());
      const mapY = heatByYear.get(code) || new Map<number, number>();
      mapY.set(dt.getFullYear(), (mapY.get(dt.getFullYear()) || 0) + pnl);
      heatByYear.set(code, mapY);

      const arrM = heatByMonth.get(code) || Array.from({ length: 12 }, () => 0);
      arrM[dt.getMonth()] += pnl;
      heatByMonth.set(code, arrM);
    }

    const groupsBySymbol = Array.from(bySymbol.values()).map((s)=> ({
      code: s.code, market: s.market, trades: s.trades, wins: s.wins, losses: s.losses,
      winRate: s.trades ? Number((s.wins / s.trades).toFixed(4)) : 0,
      pnl: Number(s.pnl.toFixed(2)), maxWin: Number(s.maxWin === -Infinity ? 0 : s.maxWin.toFixed(2)), maxLoss: Number(s.maxLoss === Infinity ? 0 : s.maxLoss.toFixed(2)),
      avgPnl: s.trades ? Number((s.pnl / s.trades).toFixed(2)) : 0,
    })).sort((a,b)=> Math.abs(b.pnl) - Math.abs(a.pnl)).slice(0, topN);

    const groupsByMarket = Array.from(byMarket.values()).map((m)=> ({
      market: m.market, trades: m.trades, wins: m.wins, losses: m.losses,
      winRate: m.trades ? Number((m.wins / m.trades).toFixed(4)) : 0,
      pnl: Number(m.pnl.toFixed(2)), avgPnl: m.trades ? Number((m.pnl / m.trades).toFixed(2)) : 0,
    }));

    const sortedSymbols = groupsBySymbol.map(g=> g.code);

    // 月度热力：按选中年的 12 个月
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const monthlyMatrix = sortedSymbols.map(code => {
      const arr = heatByMonth.get(code) || Array.from({ length: 12 }, () => 0);
      return arr.map(v => Number(v.toFixed(2)));
    });

    // 年度热力：列出所有出现的年份，按时间升序
    const uniqueYears = Array.from(years.values()).sort((a,b)=> a-b);
    const yearlyMatrix = sortedSymbols.map(code => uniqueYears.map(y => Number(((heatByYear.get(code)?.get(y) || 0)).toFixed(2))));

    return NextResponse.json({ success: true, reqId, year: yearFilter, groupsBySymbol, groupsByMarket, heatmap: { months, symbols: sortedSymbols, monthlyMatrix, years: uniqueYears, yearlyMatrix } });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const status = msg === 'Unauthorized' ? 401 : 500;
    return NextResponse.json({ success: false, error: msg, reqId }, { status });
  }
} 