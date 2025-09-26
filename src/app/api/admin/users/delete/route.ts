import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { requireRole } from '../../../../../../backend/auth/verify';

async function deleteUserHandler(req: NextRequest) {
  try {
    // 使用 better-auth 憑證，僅允許管理員
    await requireRole(req, ['admin']);

    const url = new URL(req.url);
    const userId = url.searchParams.get('userId');
    if (!userId) return NextResponse.json({ success: false, error: 'userId is required' }, { status: 400 });

    const user = await UserModel.findById(userId);
    if (!user) return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });

    if (user.role === 'admin') return NextResponse.json({ success: false, error: 'Cannot delete admin' }, { status: 400 });

    await user.deleteOne();

    return NextResponse.json({ success: true, message: 'User deleted' });
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (/Unauthorized/.test(msg)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    if (/Forbidden/.test(msg)) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    console.error('Delete user failed:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

export const DELETE = withDatabase({})(deleteUserHandler);
export {}; 