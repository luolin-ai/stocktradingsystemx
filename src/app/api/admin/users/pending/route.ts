import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { requireRole } from '../../../../../../backend/auth/verify';

async function listPendingUsersHandler(req: NextRequest) {
  try {
    // Better Auth 鉴权：仅允许管理员
    await requireRole(req, ['admin']);

    const url = new URL(req.url);
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);
    const q = (url.searchParams.get('q') || '').trim();
    const status = (url.searchParams.get('status') || 'pending').toLowerCase();
    const allowedStatus = status === 'active' ? 'active' : 'pending';
    const skip = (page - 1) * limit;

    const filter: any = { membershipStatus: allowedStatus };
    // 默认不在列表中显示管理员账号
    filter.role = { $ne: 'admin' };
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { email: regex },
        { firstName: regex },
        { lastName: regex },
        { companyName: regex }
      ];
    }

    const [items, total] = await Promise.all([
      UserModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('_id email firstName lastName companyName phone profile createdAt membershipStatus membershipExpiry isEmailVerified')
        .lean(),
      UserModel.countDocuments(filter)
    ]);

    const itemsWithPhone = (items as any[]).map((u) => {
      const ph = (u as any).phone || (u as any).profile?.phone || '';
      return { ...u, phone: String(ph) };
    });

    return NextResponse.json({
      success: true,
      data: {
        items: itemsWithPhone,
        total,
        page,
        limit,
        status: allowedStatus,
      }
    });
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (/Unauthorized/.test(msg)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    if (/Forbidden/.test(msg)) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    console.error('List pending users failed:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

export const GET = withDatabase({})(listPendingUsersHandler);
export {}; 