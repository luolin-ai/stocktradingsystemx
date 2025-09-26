import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { withDatabase } from '../../../../../backend/middleware/database';
import { UserModel } from '../../../../../backend/models/UserModel';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

async function refreshTokenHandler(req: NextRequest) {
  try {
    const refreshToken = req.cookies.get('refresh-token')?.value;

    if (!refreshToken) {
      return NextResponse.json({ success: false, error: '缺少刷新令牌' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = jwt.verify(refreshToken, JWT_SECRET) as any;
    } catch (e) {
      return NextResponse.json({ success: false, error: '刷新令牌无效或已过期' }, { status: 401 });
    }

    const user = await UserModel.findById(decoded.userId);
    if (!user) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    const newAccessToken = jwt.sign(
      {
        userId: user._id,
        email: user.email,
        role: user.role,
        membershipType: user.membershipType,
        membershipStatus: user.membershipStatus
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    const newRefreshToken = jwt.sign({ userId: user._id, type: 'refresh' }, JWT_SECRET, { expiresIn: '7d' });

    const response = NextResponse.json({
      success: true,
      data: {
        token: newAccessToken,
        refreshToken: newRefreshToken,
      }
    });

    response.cookies.set('auth-token', newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 24 * 60 * 60
    });

    response.cookies.set('refresh-token', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60
    });

    return response;
  } catch (error) {
    console.error('刷新令牌失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误，请稍后重试' }, { status: 500 });
  }
}

export const POST = withDatabase({})(refreshTokenHandler); 