import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireUserId(req);
    await connectDB();
    const { id } = await params;
    const doc = await (TradingImport as any).findOne({ userId, importId: id }).lean();
    if (!doc) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true, item: {
      importId: doc.importId,
      filename: doc.filename,
      size: doc.size,
      createdAt: doc.createdAt,
      status: doc.status,
      error: doc.error,
      payload: doc.payload,
      analysis: doc.analysis,
      stats: doc.stats,
      aiReview: doc.aiReview,
    }});
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
} 