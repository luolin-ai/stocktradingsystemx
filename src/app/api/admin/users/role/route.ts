import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { requireRole, requireUserId } from '../../../../../../backend/auth/verify';

/**
 * POST /api/admin/users/role
 * body: { userId?: string; email?: string; role: 'admin' | 'user' }
 * 说明：
 * - 仅管理员可调用
 * - 支持通过 userId 或 email 定位用户
 * - 提权：role=admin → 同步 membershipType='admin'、membershipStatus='active'
 * - 降权：role=user → 同步 membershipType='subscription'（保留 membershipStatus）
 * - 保护：禁止对 INIT_ADMIN_EMAIL 进行降权；禁止管理员自我降权
 */
async function handler(req: NextRequest) {
  try {
    if (req.method !== 'POST') {
      return NextResponse.json({ success: false, error: 'Method not allowed' }, { status: 405 });
    }

    // 管理员校验
    const { userId: adminUserId } = await requireRole(req, ['admin']);

    const { userId, email, role } = await req.json();
    if (!role || (role !== 'admin' && role !== 'user')) {
      return NextResponse.json({ success: false, error: 'Invalid role' }, { status: 400 });
    }
    if (!userId && !email) {
      return NextResponse.json({ success: false, error: 'userId or email is required' }, { status: 400 });
    }

    // 查询目标用户
    let user = userId ? await UserModel.findById(userId) : await (UserModel as any).findOne({ email });
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    // 保护逻辑
    const defaultAdminEmail = process.env.INIT_ADMIN_EMAIL || 'admin@example.com';
    if (String(user.email) === defaultAdminEmail && role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Cannot demote default admin' }, { status: 400 });
    }
    if (String(user._id) === String(adminUserId) && role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Cannot demote yourself' }, { status: 400 });
    }

    // 应用角色变更
    (user as any).role = role;
    if (role === 'admin') {
      (user as any).membershipType = 'admin';
      (user as any).membershipStatus = 'active';
    } else {
      (user as any).membershipType = 'subscription';
      // membershipStatus 保持不变
    }

    await user.save();

    return NextResponse.json({
      success: true,
      data: {
        id: user._id,
        email: user.email,
        role: (user as any).role,
        membershipType: (user as any).membershipType,
        membershipStatus: (user as any).membershipStatus,
      },
    });
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (/Unauthorized/.test(msg)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    if (/Forbidden/.test(msg)) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    console.error('Update user role failed:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

export const POST = withDatabase({})(handler); 