import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { logMonitorEvent } from '../../../../../../backend/utils/monitor';
import { sendVerificationEmail } from '../../../../../../backend/config/mail';

async function sendLoginCodeHandler(req: NextRequest) {
  try {
    console.log('📧 发送登录验证码API被调用');
    const { email } = await req.json();
    console.log('📝 登录验证码请求:', { email });

    // 验证输入
    if (!email) {
      console.error('❌ 发送登录验证码失败: 缺少邮箱地址');
      return NextResponse.json(
        { 
          success: false, 
          error: '邮箱地址不能为空' 
        },
        { status: 400 }
      );
    }

    // 验证邮箱格式
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      console.error('❌ 发送登录验证码失败: 邮箱格式无效', email);
      return NextResponse.json(
        { 
          success: false, 
          error: '请输入有效的邮箱地址' 
        },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await UserModel.findOne({ 
      email: email.toLowerCase(),
      isEmailVerified: true // 只允许已验证的邮箱使用验证码登录
    });

    if (!user) {
      console.error('❌ 发送登录验证码失败: 邮箱不存在或未验证');
      return NextResponse.json(
        { 
          success: false, 
          error: '邮箱不存在或未验证' 
        },
        { status: 400 }
      );
    }

    // 生成登录验证码 (6位数字)
    const loginCode = Math.floor(100000 + Math.random() * 900000).toString();
    console.log('🔑 生成登录验证码:', loginCode);
    
    // 保存登录验证码到用户记录
    user.loginVerificationCode = loginCode;
    user.loginVerificationExpires = new Date(Date.now() + 10 * 60 * 1000); // 10分钟有效期
    await user.save();

    // 发送验证邮件
    console.log('📧 发送登录验证码邮件...');
    const emailResult = await sendVerificationEmail(email, loginCode);
    
    if (emailResult.success) {
      console.log('✅ 登录验证码邮件发送成功:', emailResult.messageId);
      
      // 记录成功事件
      logMonitorEvent({
        type: 'connection',
        level: 'info',
        message: '发送登录验证码成功',
        data: { email }
      });

      return NextResponse.json({
        success: true,
        message: '登录验证码已发送到您的邮箱',
        data: {
          email,
          expiresIn: '10分钟'
        }
      });
    } else {
      console.error('❌ 登录验证码邮件发送失败:', emailResult.error);
      
      // 记录失败事件
      logMonitorEvent({
        type: 'error',
        level: 'error',
        message: '发送登录验证码失败',
        data: { email, error: emailResult.error }
      });

      return NextResponse.json(
        { 
          success: false, 
          error: '发送验证码失败，请稍后重试' 
        },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error('❌ 发送登录验证码过程中发生错误:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '发送登录验证码失败',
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

export const POST = withDatabaseAndHealthCheck(sendLoginCodeHandler); 