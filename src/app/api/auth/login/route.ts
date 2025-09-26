import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../backend/middleware/database';
import { UserModel } from '../../../../../backend/models/UserModel';
import { logMonitorEvent } from '../../../../../backend/utils/monitor';
import jwt from 'jsonwebtoken';
import { t, getLocaleFromRequest } from '../../../../../backend/i18n';
import { TokenName } from '../../../../../backend/auth/verify';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

async function loginHandler(req: NextRequest) {
  try {
    console.log('🔐 登录API被调用');
    const { email, password, rememberMe = false } = await req.json();
    console.log('📝 登录请求:', { email, password: '******', rememberMe });

    // 验证输入
    if (!email || !password) {
      console.error('❌ 登录失败: 缺少必填字段');
      return NextResponse.json(
        { 
          success: false, 
          error: '邮箱和密码不能为空' 
        },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await UserModel.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user) {
      console.error('❌ 登录失败: 用户不存在', email);
      return NextResponse.json(
        { 
          success: false, 
          error: '邮箱或密码错误' 
        },
        { status: 400 }
      );
    }

    // 验证密码
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      console.error('❌ 登录失败: 密码错误', email);
      return NextResponse.json(
        { 
          success: false, 
          error: '邮箱或密码错误' 
        },
        { status: 400 }
      );
    }

    // 检查邮箱验证状态（管理员豁免）
    if (!user.isEmailVerified && user.role !== 'admin') {
      console.error('❌ 登录失败: 邮箱未验证', email);
      return NextResponse.json(
        { 
          success: false, 
          error: '请先验证您的邮箱' 
        },
        { status: 400 }
      );
    }

    // 检查会员状态
    const locale = getLocaleFromRequest(req);
    if (user.membershipStatus === 'pending' && user.role !== 'admin') {
      return NextResponse.json(
        {
          success: false,
          error: t('auth.status.pending', locale)
        },
        { status: 403 }
      );
    }
    if (user.membershipStatus === 'expired') {
      console.log('⚠️ 用户会员已过期:', email);
      // 允许登录，但可在前端提示续费
    }

    // 生成JWT令牌
    const token = jwt.sign(
      { 
        userId: user._id, 
        email: user.email, 
        role: user.role,
        membershipType: user.membershipType,
        membershipStatus: user.membershipStatus
      },
      process.env.JWT_SECRET || JWT_SECRET,
      { expiresIn: rememberMe ? '7d' : '24h' }
    );

    // 生成刷新令牌
    const refreshToken = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || JWT_SECRET,
      { expiresIn: '7d' }
    );

    // 更新最后登录时间
    user.lastLoginAt = new Date();
    await user.save();

    logMonitorEvent({
      type: 'connection',
      level: 'info',
      message: '用户登录',
      data: { email: user.email, role: user.role }
    });

    console.log('✅ 用户登录成功:', { email: user.email });

    // 创建响应
    const response = NextResponse.json({
      success: true,
      message: '登录成功',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          membershipType: user.membershipType,
          membershipStatus: user.membershipStatus,
          membershipExpiry: user.membershipExpiry,
          isEmailVerified: user.isEmailVerified,
          companyId: (user as any).companyId,
          companyName: (user as any).companyName,
          isCompanyAdmin: (user as any).isCompanyAdmin,
          inviteCode: (user as any).inviteCode,
          lastLogin: user.lastLoginAt,
          phone: (user as any).phone,
        },
        token,
        refreshToken
      }
    });

    // 设置认证 Cookie（统一名称 INNOXai_token）
    const maxAge = rememberMe ? 7 * 24 * 60 * 60 : 24 * 60 * 60; // 7天或1天
    response.cookies.set(TokenName, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge
    });

    response.cookies.set('refresh-token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 // 7天
    });

    return response;

  } catch (error) {
    console.error('登录错误:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: '服务器错误，请稍后重试' 
      },
      { status: 500 }
    );
  }
}

export const POST = withDatabase({})(loginHandler); 