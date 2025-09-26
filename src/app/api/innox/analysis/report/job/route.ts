import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '../../../../../../../backend/auth/verify';
import { connectDB } from '../../../../../../../backend/common/database';
import { AnalysisJob } from '../../../../../../../backend/models/AnalysisJob';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const userId = await requireUserId(req);
    const { searchParams } = new URL(req.url);
    const jobId = String(searchParams.get('jobId') || '').trim();
    if (!jobId) return NextResponse.json({ success: false, error: 'jobId required' }, { status: 400 });
    const doc = await (AnalysisJob as any).findOne({ userId, jobId }).lean();
    if (!doc) return NextResponse.json({ success: false, error: 'NOT_FOUND' }, { status: 404 });
    return NextResponse.json({ success: true, data: doc });
  } catch (e:any) {
    const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
  }
} 