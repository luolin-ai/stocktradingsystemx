import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const importId = searchParams.get('importId') || '';
  try {
    const userId = await requireUserId(req);
    await connectDB();
    const doc = await (TradingImport as any).findOne({ userId, importId }, { _id:0, importId:1, status:1, error:1, createdAt:1, updatedAt:1 }).lean();
    if (!doc) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true, job: doc });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
} 