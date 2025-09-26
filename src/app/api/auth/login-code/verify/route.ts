import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { logMonitorEvent } from '../../../../../../backend/utils/monitor';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

async function verifyLoginCodeHandler(req: NextRequest) {
  try {
    console.log('🔐 验证登录验证码API被调用');
    const { email, code, rememberMe = false } = await req.json();
    console.log('📝 验证登录验证码请求:', { email, code: '******', rememberMe });

    // 验证输入
    if (!email || !code) {
      console.error('❌ 验证登录验证码失败: 缺少必填字段');
      return NextResponse.json(
        { 
          success: false, 
          error: '邮箱和验证码不能为空' 
        },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await UserModel.findOne({ 
      email: email.toLowerCase(),
      isEmailVerified: true,
      loginVerificationCode: code
    });

    if (!user) {
      console.error('❌ 验证登录验证码失败: 无效的验证码或邮箱');
      return NextResponse.json(
        { 
          success: false, 
          error: '无效的验证码或邮箱' 
        },
        { status: 400 }
      );
    }

    // 检查验证码是否过期
    if (user.loginVerificationExpires && user.loginVerificationExpires < new Date()) {
      console.error('❌ 验证登录验证码失败: 验证码已过期');
      return NextResponse.json(
        { 
          success: false, 
          error: '验证码已过期，请重新获取' 
        },
        { status: 400 }
      );
    }

    // 清除验证码
    user.loginVerificationCode = undefined;
    user.loginVerificationExpires = undefined;
    
    // 更新最后登录时间
    user.lastLoginAt = new Date();
    await user.save();

    // 生成JWT令牌
    const token = jwt.sign(
      { 
        userId: user._id, 
        email: user.email,
        role: user.role 
      },
      JWT_SECRET,
      { expiresIn: rememberMe ? '7d' : '24h' }
    );

    // 生成刷新令牌
    const refreshToken = jwt.sign(
      { 
        userId: user._id,
        type: 'refresh'
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // 记录登录事件
    logMonitorEvent({
      type: 'connection',
      level: 'info',
      message: '用户通过验证码登录',
      data: { email: user.email, role: user.role }
    });

    console.log('✅ 用户通过验证码登录成功:', { email: user.email });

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
          isEmailVerified: user.isEmailVerified
        },
        token,
        refreshToken
      }
    });

    // 设置认证 Cookie
    const maxAge = rememberMe ? 7 * 24 * 60 * 60 : 24 * 60 * 60; // 7天或1天
    
    response.cookies.set('auth-token', token, {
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
    console.error('❌ 验证登录验证码过程中发生错误:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '验证登录验证码失败',
      data: { error: error instanceof Error ? error.message : '未知错误' }
    });

    return NextResponse.json(
      { 
        success: false, 
        error: '服务器错误，请稍后重试' 
      },
      { status: 500 }
    );
  }
}

export const POST = withDatabaseAndHealthCheck(verifyLoginCodeHandler); 