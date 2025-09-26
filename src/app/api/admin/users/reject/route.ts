import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { requireRole } from '../../../../../../backend/auth/verify';

async function rejectUserHandler(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId } = body || {};

    if (!userId) return NextResponse.json({ success: false, error: 'userId is required' }, { status: 400 });

    // Better Auth 管理员鉴权
    await requireRole(req, ['admin']);

    const user = await UserModel.findById(userId);
    if (!user) return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });

    user.membershipStatus = 'pending';
    user.isEmailVerified = false;
    user.emailVerificationCode = undefined as any;
    await user.save();

    return NextResponse.json({ success: true, message: 'User rejected' });
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (/Unauthorized/.test(msg)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    if (/Forbidden/.test(msg)) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    console.error('Reject user failed:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

export const POST = withDatabase({})(rejectUserHandler); 