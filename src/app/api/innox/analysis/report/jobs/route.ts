import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '../../../../../../../backend/auth/verify';
import { connectDB } from '../../../../../../../backend/common/database';
import { AnalysisJob } from '../../../../../../../backend/models/AnalysisJob';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const userId = await requireUserId(req);
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get('page') || '1'));
    const size = Math.min(100, Math.max(1, Number(searchParams.get('size') || '20')));
    const skip = (page - 1) * size;
    const [items, total] = await Promise.all([
      (AnalysisJob as any).find({ userId }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(size).lean(),
      (AnalysisJob as any).countDocuments({ userId })
    ]);
    return NextResponse.json({ success: true, data: { items, total, page, size } });
  } catch (e:any) {
    const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
  }
} 