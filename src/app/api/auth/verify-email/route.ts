import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../backend/middleware/database';
import { UserModel } from '../../../../../backend/models/UserModel';
import { logMonitorEvent } from '../../../../../backend/utils/monitor';

export const POST = withDatabaseAndHealthCheck(async (req: NextRequest) => {
  try {
    console.log('📧 邮箱验证API被调用');
    const body = await req.json();
    const { email, code } = body;
    console.log('📝 验证数据:', { email, code });

    // 验证输入
    if (!email || !code) {
      console.error('❌ 验证失败: 缺少必填字段');
      return NextResponse.json(
        { 
          success: false, 
          error: '邮箱和验证码不能为空' 
        },
        { status: 400 }
      );
    }

    if (typeof code !== 'string' || code.length !== 6) {
      console.error('❌ 验证失败: 验证码格式无效');
      return NextResponse.json(
        { 
          success: false, 
          error: '验证码格式无效' 
        },
        { status: 400 }
      );
    }

    console.log('🔍 查找用户...');
    // 查找用户（带一次自动重试，处理冷启动瞬时失败）
    async function findUserWithRetry() {
      try {
        return await UserModel.findOne({ 
          email: email.toLowerCase(),
          emailVerificationCode: code,
          isEmailVerified: false
        });
      } catch (e: any) {
        if (e?.code === 'ECONNRESET' || /aborted|AbortError/i.test(String(e?.message))) {
          console.warn('⚠️ 首次查找用户失败，短延迟重试中...');
          await new Promise(r => setTimeout(r, 300));
          return await UserModel.findOne({ 
            email: email.toLowerCase(),
            emailVerificationCode: code,
            isEmailVerified: false
          });
        }
        throw e;
      }
    }

    const user = await findUserWithRetry();

    if (!user) {
      console.error('❌ 验证失败: 无效的验证码或邮箱');
      return NextResponse.json(
        { 
          success: false, 
          error: '无效的验证码或邮箱' 
        },
        { status: 400 }
      );
    }

    console.log('✅ 验证成功，更新用户状态...');
    // 更新用户状态
    user.isEmailVerified = true;
    user.emailVerificationCode = undefined; // 清除验证码
    await user.save();

    // 记录成功事件
    logMonitorEvent({
      type: 'connection',
      level: 'info',
      message: '邮箱验证成功',
      data: { email }
    });

    console.log('✅ 邮箱验证完成:', email);
 
    return NextResponse.json({
      success: true,
      message: '邮箱验证成功',
      data: {
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isEmailVerified: true
      }
    });
    
  } catch (error) {
    console.error('❌ 邮箱验证失败:', error);
    
    // 记录错误
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '邮箱验证失败',
      data: { error: error instanceof Error ? error.message : '未知错误' }
    });
    
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : '服务器错误，请稍后重试' 
      },
      { status: 500 }
    );
  }
}); 