import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = String(searchParams.get('q') || '').trim();
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const sortField = searchParams.get('sort') || 'createdAt';
  const sortOrder = (searchParams.get('order') || 'desc').toLowerCase() === 'asc' ? 1 : -1;
  try {
    const userId = await requireUserId(req);
    await connectDB();
    const cond: any = { userId };
    if (q) cond.filename = { $regex: q, $options: 'i' };
    if (from || to) {
      cond.createdAt = {};
      if (from) cond.createdAt.$gte = new Date(from);
      if (to) cond.createdAt.$lte = new Date(to);
    }
    const list = await (TradingImport as any)
      .find(cond, { _id: 0, importId: 1, filename: 1, size: 1, stats: 1, createdAt: 1, status: 1 })
      .sort({ [sortField]: sortOrder })
      .lean();

    const rows = [
      ['importId','createdAt','filename','sizeKB','totalTrades','winRate','pnlUSD','status'],
      ...list.map((it:any)=> [
        it.importId,
        new Date(it.createdAt).toISOString(),
        it.filename || '',
        it.size ? (it.size/1024).toFixed(1) : '',
        it.stats?.totalTrades ?? '',
        typeof it.stats?.winRate === 'number' ? (it.stats.winRate*100).toFixed(2)+'%' : '',
        typeof it.stats?.pnlUSD === 'number' ? it.stats.pnlUSD.toFixed(2) : '',
        it.status || ''
      ])
    ];
    const csv = rows.map(r=> r.map(v=> String(v).replace(/"/g,'""')).map(v=>`"${v}"`).join(',')).join('\n');

    return new NextResponse(csv, { status: 200, headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="imports.csv"' } });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
} 