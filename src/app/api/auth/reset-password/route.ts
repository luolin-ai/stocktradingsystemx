import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../backend/middleware/database';
import { userService } from '../../../../../backend/services/UserService';
import { validatePasswordResetData, sanitizeInput } from '../../../../../backend/utils/validation';
import { logMonitorEvent } from '../../../../../backend/utils/monitor';

export const POST = withDatabaseAndHealthCheck(async (req: NextRequest) => {
  try {
    const body = await req.json();
    
    // 清理输入数据
    const cleanData = {
      token: sanitizeInput(body.token || ''),
      newPassword: body.newPassword || ''
    };

    // 验证输入数据
    const validation = validatePasswordResetData(cleanData);
    if (!validation.isValid) {
      return NextResponse.json(
        { 
          success: false, 
          error: '输入数据验证失败',
          details: validation.errors 
        },
        { status: 400 }
      );
    }

    // 重置密码
    const result = await userService.resetPassword(cleanData.token, cleanData.newPassword);
    
    if (!result.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: result.error 
        },
        { status: 400 }
      );
    }

    // 记录成功事件
    logMonitorEvent({
      type: 'connection',
      level: 'info',
      message: '密码重置成功'
    });

    return NextResponse.json({
      success: true,
      message: '密码重置成功，请使用新密码登录'
    });

  } catch (error) {
    console.error('密码重置失败:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '密码重置失败',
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