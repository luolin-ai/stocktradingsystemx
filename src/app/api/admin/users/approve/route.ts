import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { t, getLocaleFromRequest } from '../../../../../../backend/i18n';
import { requireRole } from '../../../../../../backend/auth/verify';

async function approveUserHandler(req: NextRequest) {
  try {
    const locale = getLocaleFromRequest(req);
    const body = await req.json();
    const { userId, membershipExpiryDays, membershipExpiryDate } = body || {};

    if (!userId) {
      return NextResponse.json({ success: false, error: 'userId is required' }, { status: 400 });
    }

    // Better Auth 管理员鉴权
    await requireRole(req, ['admin']);

    // 审批用户
    const user = await UserModel.findById(userId);
    if (!user) {
      return NextResponse.json({ success: false, error: t('auth.errors.userNotFound', locale) }, { status: 404 });
    }

    user.membershipStatus = 'active';
    if (membershipExpiryDate) {
      const d = new Date(membershipExpiryDate);
      if (!isNaN(d.getTime())) user.membershipExpiry = d;
    } else if (typeof membershipExpiryDays === 'number' && membershipExpiryDays > 0) {
      user.membershipExpiry = new Date(Date.now() + membershipExpiryDays * 24 * 60 * 60 * 1000);
    }

    await user.save();

    return NextResponse.json({
      success: true,
      message: 'User approved successfully',
      data: {
        id: user._id,
        email: user.email,
        membershipStatus: user.membershipStatus,
        membershipExpiry: user.membershipExpiry,
      }
    });
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (/Unauthorized/.test(msg)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    if (/Forbidden/.test(msg)) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    console.error('Approve user failed:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

export const POST = withDatabase({})(approveUserHandler); 