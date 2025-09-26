import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/../backend/common/database';
import { AIReview } from '@/../backend/models/AIReview';
import { requireRole } from '@/../backend/auth/verify';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    await requireRole(req, ['admin']);
    await connectDB();
    const body = await req.json().catch(() => ({}));
    const symbol = (body?.symbol ? String(body.symbol) : '').trim().toUpperCase();
    const lang = (body?.lang ? String(body.lang) : '').trim();

    const filter: any = {};
    if (symbol) filter.symbol = symbol;
    if (lang) filter.lang = lang;

    const matched = await (AIReview as any).countDocuments(filter);
    const res = await (AIReview as any).deleteMany(filter);
    const deleted = (res?.deletedCount) || 0;

    return NextResponse.json({ success: true, matched, deleted, filter });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const status = msg === 'Unauthorized' ? 401 : (msg === 'Forbidden' ? 403 : 500);
    return NextResponse.json({ success: false, error: msg }, { status });
  }
} 