import { NextRequest, NextResponse } from 'next/server';

/**
 * 模拟邮箱验证API处理函数
 * 此API不依赖数据库连接，用于前端开发和测试
 */
export async function POST(req: NextRequest) {
  console.log('📧 模拟邮箱验证API被调用');
  
  try {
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

    // 检查全局存储的验证码
    const storedCode = global.mockVerificationCodes?.[email.toLowerCase()];
    
    if (!storedCode || storedCode !== code) {
      console.error('❌ 验证失败: 无效的验证码');
      return NextResponse.json(
        { 
          success: false, 
          error: '无效的验证码' 
        },
        { status: 400 }
      );
    }

    console.log('✅ 验证成功');
    
    // 清除验证码
    if (global.mockVerificationCodes) {
      delete global.mockVerificationCodes[email.toLowerCase()];
    }

    // 模拟延迟
    await new Promise(resolve => setTimeout(resolve, 500));
    
    return NextResponse.json({
      success: true,
      message: '邮箱验证成功',
      data: {
        email: email,
        firstName: 'Mock',
        lastName: 'User'
      }
    });
    
  } catch (error) {
    console.error('❌ 模拟邮箱验证失败:', error);
    
    return NextResponse.json(
      { 
        success: false, 
        error: '服务器错误，请稍后重试',
        details: error instanceof Error ? error.message : '未知错误'
      },
      { status: 500 }
    );
  }
} 