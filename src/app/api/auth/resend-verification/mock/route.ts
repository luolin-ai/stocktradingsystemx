import { NextRequest, NextResponse } from 'next/server';

/**
 * 模拟重新发送验证码API处理函数
 * 此API不依赖数据库连接，用于前端开发和测试
 */
export async function POST(req: NextRequest) {
  console.log('📧 模拟重新发送验证码API被调用');
  
  try {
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

    // 生成新的验证码
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    console.log('🔑 模拟生成新验证码:', verificationCode);
    
    // 模拟邮件发送
    console.log('📧 模拟发送验证邮件到:', email);
    console.log('📧 邮件内容: 新验证码为', verificationCode);

    // 将验证码存储在全局对象中
    if (!global.mockVerificationCodes) {
      global.mockVerificationCodes = {};
    }
    global.mockVerificationCodes[email.toLowerCase()] = verificationCode;
    
    // 模拟延迟
    await new Promise(resolve => setTimeout(resolve, 500));
    
    return NextResponse.json({
      success: true,
      message: '验证码已重新发送到您的邮箱'
    });
    
  } catch (error) {
    console.error('❌ 模拟重发验证码失败:', error);
    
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