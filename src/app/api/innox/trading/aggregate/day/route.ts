import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';
import { analyzeStatement, type ConvertResponse, parseDateTime } from '@/utils/trading/statement-analytics';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const reqId = Math.random().toString(36).slice(2, 8);
  try {
    const userId = await requireUserId(req);
    await connectDB();
    const body = await req.json().catch(() => ({}));
    const date = String(body?.date || ''); // YYYY-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ success: false, error: 'Invalid date', reqId }, { status: 400 });
    }

    const docs = await (TradingImport as any).find({ userId }, { _id: 0, payload: 1 }).lean();

    const rows: any[] = [];
    for (const d of docs) {
      const pr: ConvertResponse | undefined = d?.payload;
      if (pr?.trades?.rows?.length) {
        for (const r of pr.trades.rows) {
          const dt = parseDateTime((r as any).datetime);
          const key = `${dt.getFullYear()}-${(dt.getMonth() + 1).toString().padStart(2, '0')}-${dt.getDate().toString().padStart(2, '0')}`;
          if (key === date) rows.push(r);
        }
      }
    }

    const payload: ConvertResponse = { trades: { rows } } as any;
    const analysis = analyzeStatement(payload);

    return NextResponse.json({ success: true, reqId, date, count: rows.length, analysis, rows });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const status = msg === 'Unauthorized' ? 401 : 500;
    return NextResponse.json({ success: false, error: msg, reqId }, { status });
  }
} 