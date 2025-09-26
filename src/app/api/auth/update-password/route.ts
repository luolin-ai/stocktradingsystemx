import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../backend/middleware/database';
import { UserModel } from '../../../../../backend/models/UserModel';
import { requireUserId } from '../../../../../backend/auth/verify';

async function handler(req: NextRequest) {
  try {
    if (req.method !== 'POST') {
      return NextResponse.json({ success: false, error: 'Method not allowed' }, { status: 405 });
    }

    // 使用 Better Auth 会话鉴权
    const userId = await requireUserId(req);

    const { oldPassword, newPassword } = await req.json();
    if (typeof oldPassword !== 'string' || typeof newPassword !== 'string') {
      return NextResponse.json({ success: false, error: '参数不正确' }, { status: 400 });
    }
    if (newPassword.length < 6) {
      return NextResponse.json({ success: false, error: '新密码长度至少6位' }, { status: 400 });
    }

    const user = await UserModel.findById(userId);
    if (!user) return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });

    const ok = await (user as any).comparePassword(oldPassword);
    if (!ok) return NextResponse.json({ success: false, error: '旧密码不正确' }, { status: 400 });

    (user as any).password = newPassword; // 由 pre('save') 自动哈希
    await user.save();

    return NextResponse.json({ success: true, message: '密码已更新' });
  } catch (error: any) {
    if (error?.message === 'Unauthorized') {
      return NextResponse.json({ success: false, error: '未授权访问' }, { status: 401 });
    }
    if (error?.message === 'Forbidden') {
      return NextResponse.json({ success: false, error: '权限不足' }, { status: 403 });
    }
    console.error('更新密码失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误，请稍后重试' }, { status: 500 });
  }
}

export {} // ensure module
export const POST = withDatabaseAndHealthCheck(handler); 