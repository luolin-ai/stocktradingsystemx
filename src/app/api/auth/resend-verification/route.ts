import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../backend/middleware/database';
import { UserModel } from '../../../../../backend/models/UserModel';
import { logMonitorEvent } from '../../../../../backend/utils/monitor';
import { sendVerificationEmail } from '../../../../../backend/config/mail';

export const POST = withDatabaseAndHealthCheck(async (req: NextRequest) => {
  try {
    console.log('📧 重新发送验证码API被调用');
    const body = await req.json();
    const { email } = body;
    console.log('📝 重发验证码请求:', { email });

    // 验证输入
    if (!email) {
      console.error('❌ 重发验证码失败: 缺少邮箱地址');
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
      console.error('❌ 重发验证码失败: 邮箱格式无效', email);
      return NextResponse.json(
        { 
          success: false, 
          error: '请输入有效的邮箱地址' 
        },
        { status: 400 }
      );
    }

    console.log('🔍 查找用户...');
    // 查找用户
    const user = await UserModel.safeFind({ 
      email: email.toLowerCase(),
      isEmailVerified: false
    });

    if (!user) {
      console.error('❌ 重发验证码失败: 邮箱不存在或已验证');
      return NextResponse.json(
        { 
          success: false, 
          error: '邮箱不存在或已验证' 
        },
        { status: 400 }
      );
    }

    console.log('🔑 生成新的验证码...');
    // 生成新的验证码
    const verificationCode = user.generateEmailVerificationCode();
    console.log('🔑 新验证码:', verificationCode);
    await user.save();

    // 发送验证邮件
    console.log('📧 发送验证邮件...');
    const emailResult = await sendVerificationEmail(email, verificationCode);
    
    if (emailResult.success) {
      console.log('✅ 验证邮件发送成功:', emailResult.messageId);
      
      // 记录成功事件
      logMonitorEvent({
        type: 'connection',
        level: 'info',
        message: '重新发送验证码成功',
        data: { email }
      });

      return NextResponse.json({
        success: true,
        message: '验证码已重新发送到您的邮箱'
      });
    } else {
      console.error('❌ 验证邮件发送失败:', emailResult.error);
      
      // 记录失败事件
      logMonitorEvent({
        type: 'error',
        level: 'error',
        message: '重新发送验证码失败',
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
    console.error('❌ 重发验证码过程中发生错误:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '重发验证码失败',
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
}); 