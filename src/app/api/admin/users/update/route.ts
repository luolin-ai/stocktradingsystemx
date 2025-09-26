import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { requireRole } from '../../../../../../backend/auth/verify';

async function updateUserHandler(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, phone, companyName, firstName, lastName, membershipStatus, membershipExpiry, newPassword } = body || {};

    if (!userId) return NextResponse.json({ success: false, error: 'userId is required' }, { status: 400 });

    // Better Auth 管理员鉴权
    await requireRole(req, ['admin']);

    const user = await UserModel.findById(userId);
    if (!user) return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });

    if (typeof phone === 'string') (user as any).phone = phone;
    if (typeof companyName === 'string') (user as any).companyName = companyName;
    if (typeof firstName === 'string') (user as any).firstName = firstName;
    if (typeof lastName === 'string') (user as any).lastName = lastName;
    if (typeof membershipStatus === 'string') (user as any).membershipStatus = membershipStatus;
    if (membershipExpiry) {
      const d = new Date(membershipExpiry);
      if (!isNaN(d.getTime())) (user as any).membershipExpiry = d;
    }
    if (typeof newPassword === 'string' && newPassword.length >= 6) {
      (user as any).password = newPassword;
    }

    await user.save();

    return NextResponse.json({ success: true, data: { id: user._id, phone: (user as any).phone } });
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (/Unauthorized/.test(msg)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    if (/Forbidden/.test(msg)) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    console.error('Update user failed:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

export const POST = withDatabase({})(updateUserHandler); 