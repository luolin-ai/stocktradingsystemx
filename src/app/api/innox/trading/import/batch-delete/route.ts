import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const userId = await requireUserId(req);
    await connectDB();
    const body = await req.json().catch(()=>({}));
    const ids: string[] = Array.isArray(body?.importIds) ? body.importIds : [];
    if (!ids.length) return NextResponse.json({ success: false, error: 'importIds required' }, { status: 400 });
    const res = await (TradingImport as any).deleteMany({ userId, importId: { $in: ids } });
    return NextResponse.json({ success: true, deleted: res?.deletedCount || 0 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
} 