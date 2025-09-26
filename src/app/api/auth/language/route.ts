import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../backend/middleware/database';
import { requireUserId } from '../../../../../backend/auth/verify';
import { User } from '../../../../../backend/models/User';

export const runtime = 'nodejs';

export const GET = withDatabase({})(async (req: NextRequest) => {
  try {
    const userId = await requireUserId(req);
    const u: any = await (User as any).findOne({ _id: userId }).lean();
    const language = String(u?.preferences?.language || 'zh-HK');
    return NextResponse.json({ success: true, data: { language } });
  } catch (e: any) {
    const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
  }
});

export const PATCH = withDatabase({})(async (req: NextRequest) => {
  try {
    const userId = await requireUserId(req);
    const body = await req.json().catch(()=>({}));
    let language = String(body?.language || '').trim();
    const allowed = ['zh-HK','zh-CN','en'];
    if (!allowed.includes(language)) language = 'zh-HK';
    await (User as any).updateOne({ _id: userId }, { $set: { 'preferences.language': language } });
    return NextResponse.json({ success: true, data: { language } });
  } catch (e: any) {
    const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
  }
}); 