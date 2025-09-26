import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '../../../../../../../backend/auth/verify';
import { AnalysisReport } from '../../../../../../../backend/models/AnalysisReport';
import { connectDB } from '../../../../../../../backend/common/database';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const userId = await requireUserId(req);
    const doc = await (AnalysisReport as any)
      .findOne({ userId })
      .sort({ createdAt: -1 })
      .lean();
    if (!doc) return NextResponse.json({ success: true, data: null });
    return NextResponse.json({ success: true, data: { url: doc.publicUrl, title: doc.title || '', createdAt: doc.createdAt, reportId: doc.reportId, symbol: doc.symbol || '', size: doc.size || undefined } });
  } catch (e: any) {
    const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
  }
} 