import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';
import { analyzeStatement, type ConvertResponse, parseDateTime, fifoMatchTrades } from '@/utils/trading/statement-analytics';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const reqId = Math.random().toString(36).slice(2,8);
  try {
    const userId = await requireUserId(req);
    await connectDB();
    const body = await req.json().catch(()=>({}));
    const from = body?.from ? new Date(body.from) : null;
    const to = body?.to ? new Date(body.to) : null;

    const query: any = { userId };
    if (from || to) query.createdAt = {};
    if (from) query.createdAt.$gte = from;
    if (to) query.createdAt.$lte = to;

    const docs = await (TradingImport as any).find(query, { _id:0, payload:1 }).lean();

    const rows: any[] = [];
    for (const d of docs) {
      const pr: ConvertResponse | undefined = d?.payload;
      if (pr?.trades?.rows?.length) {
        for (const r of pr.trades.rows) {
          const dt = parseDateTime(r.datetime);
          if (from && dt < from) continue;
          if (to && dt > to) continue;
          rows.push(r);
        }
      }
    }

    const payload: ConvertResponse = { trades: { rows } } as any;
    const analysis = analyzeStatement(payload);

    const matches = fifoMatchTrades(rows as any);

    // 年度统计
    const yearCount = new Map<number, number>();
    const yearPnl = new Map<number, number>();
    // 月度统计（按年）
    const monthCountByYear = new Map<number, number[]>();
    const monthPnlByYear = new Map<number, number[]>();
    // 每日统计（用于 day-of-month）
    const dayPnlMap = new Map<string, number>();
    const dayCountMap = new Map<string, number>();

    for (const m of matches) {
      const y = m.openTime.getFullYear();
      const mon = m.openTime.getMonth(); // 0-11
      yearCount.set(y, (yearCount.get(y) || 0) + 1);
      yearPnl.set(y, (yearPnl.get(y) || 0) + Number(m.pnl || 0));

      const arrC = monthCountByYear.get(y) || Array.from({ length: 12 }, () => 0);
      const arrP = monthPnlByYear.get(y) || Array.from({ length: 12 }, () => 0);
      arrC[mon] += 1;
      arrP[mon] += Number(m.pnl || 0);
      monthCountByYear.set(y, arrC);
      monthPnlByYear.set(y, arrP);

      const dayKey = `${y}-${(mon+1).toString().padStart(2,'0')}-${m.openTime.getDate().toString().padStart(2,'0')}`;
      dayPnlMap.set(dayKey, (dayPnlMap.get(dayKey) || 0) + Number(m.pnl || 0));
      dayCountMap.set(dayKey, (dayCountMap.get(dayKey) || 0) + 1);
    }

    const countsByYear = Array.from(yearCount.entries()).sort((a,b)=> a[0]-b[0]).map(([y,c])=>({ label: String(y), value: c }));
    const pnlByYear = Array.from(yearPnl.entries()).sort((a,b)=> a[0]-b[0]).map(([y,p])=>({ label: String(y), value: Number(p.toFixed(2)) }));

    const countsByMonth: Record<string, { label: string; value: number }[]> = {};
    const pnlByMonth: Record<string, { label: string; value: number }[]> = {};
    for (const [y, arr] of monthCountByYear.entries()) {
      countsByMonth[String(y)] = arr.map((v, i)=>({ label: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i], value: v }));
    }
    for (const [y, arr] of monthPnlByYear.entries()) {
      pnlByMonth[String(y)] = arr.map((v, i)=>({ label: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i], value: Number(v.toFixed(2)) }));
    }

    const seriesByDay = Array.from(dayPnlMap.entries()).sort((a,b)=> a[0].localeCompare(b[0])).map(([label, value])=>({ label, value: Number(value.toFixed(2)) }));
    const seriesCountByDay = Array.from(dayCountMap.entries()).sort((a,b)=> a[0].localeCompare(b[0])).map(([label, value])=>({ label, value }));

    return NextResponse.json({ success: true, reqId, count: rows.length, analysis, seriesByDay, seriesCountByDay, countsByYear, pnlByYear, countsByMonth, pnlByMonth });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const status = msg === 'Unauthorized' ? 401 : 500;
    return NextResponse.json({ success: false, error: msg, reqId }, { status });
  }
} 