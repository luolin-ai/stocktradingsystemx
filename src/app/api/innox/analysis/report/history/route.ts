import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '../../../../../../../backend/auth/verify';
import { AnalysisReport } from '../../../../../../../backend/models/AnalysisReport';
import { connectDB } from '../../../../../../../backend/common/database';

function buildDisplayTitle(it: any): string {
  try {
    const title = String(it?.title || '').trim();
    const lower = title.toLowerCase();
    const isGeneric = !title || title === '分析' || title === '分析報告' || lower === 'analysis' || lower === 'report' || lower.includes('html') || /\.html?$/i.test(title);
    if (!isGeneric) return title;
    const sym = String(it?.symbol || '').trim();
    if (sym) return `${sym} 分析報告`;
    const rid = String(it?.reportId || '').trim();
    if (rid) return `分析報告 ${rid.slice(-6)}`;
    return '分析報告';
  } catch { return '分析報告'; }
}

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const userId = await requireUserId(req);
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get('page') || '1'));
    const size = Math.min(100, Math.max(1, Number(searchParams.get('size') || '20')));
    const skip = (page - 1) * size;
    const [items, total] = await Promise.all([
      (AnalysisReport as any).find({ userId }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(size).lean(),
      (AnalysisReport as any).countDocuments({ userId })
    ]);
    const mapped = (items || []).map((it: any) => ({ ...it, displayTitle: buildDisplayTitle(it) }));
    return NextResponse.json({ success: true, data: { items: mapped, total, page, size } });
  } catch (e: any) {
    const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
  }
} 