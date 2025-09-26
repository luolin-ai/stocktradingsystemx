import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../backend/middleware/database';
import { userService } from '../../../../../backend/services/UserService';
import { validateEmailFormat, sanitizeInput } from '../../../../../backend/utils/validation';
import { logMonitorEvent } from '../../../../../backend/utils/monitor';

export const POST = withDatabaseAndHealthCheck(async (req: NextRequest) => {
  try {
    const body = await req.json();
    const email = sanitizeInput(body.email || '');

    // 验证邮箱格式
    if (!email || !validateEmailFormat(email)) {
      return NextResponse.json(
        { 
          success: false, 
          error: '请输入有效的邮箱地址' 
        },
        { status: 400 }
      );
    }

    // 发送密码重置邮件
    const result = await userService.forgotPassword(email);
    
    // 无论用户是否存在，都返回成功消息（安全考虑）
    if (!result.success) {
      console.warn('忘记密码处理失败:', result.error);
    }

    // 记录事件
    logMonitorEvent({
      type: 'connection',
      level: 'info',
      message: '忘记密码请求',
      data: { email }
    });

    return NextResponse.json({
      success: true,
      message: '如果该邮箱已注册，重置链接已发送到您的邮箱'
    });

  } catch (error) {
    console.error('忘记密码处理失败:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '忘记密码处理失败',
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