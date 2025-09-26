import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';
import { requireRole } from '@/../backend/auth/verify';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    // admin only
    const { userId: adminUserId } = await requireRole(req, ['admin']);
    await connectDB();
    const body = await req.json().catch(() => ({}));
    const userId = body?.userId ? String(body.userId).trim() : '';
    const dryRun = Boolean(body?.dryRun);

    const filter: any = userId ? { userId } : {};
    const matchCount = await (TradingImport as any).countDocuments({ ...filter, aiReview: { $exists: true } });

    if (dryRun) {
      return NextResponse.json({ success: true, dryRun: true, matched: matchCount, modified: 0 });
    }

    const res = await (TradingImport as any).updateMany(filter, { $unset: { aiReview: 1 } });
    const modified = (res?.modifiedCount ?? res?.nModified) || 0;

    return NextResponse.json({ success: true, matched: matchCount, modified, by: adminUserId, userId: userId || undefined });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const status = msg === 'Unauthorized' ? 401 : (msg === 'Forbidden' ? 403 : 500);
    return NextResponse.json({ success: false, error: msg }, { status });
  }
} 