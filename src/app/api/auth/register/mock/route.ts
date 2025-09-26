import { NextRequest, NextResponse } from 'next/server';

/**
 * 模拟注册API处理函数
 * 此API不依赖数据库连接，用于前端开发和测试
 */
export async function POST(req: NextRequest) {
  console.log('👤 模拟注册API被调用');
  
  try {
    console.log('🔄 解析注册请求数据...');
    const { email, password, firstName, lastName } = await req.json();
    console.log('📝 注册数据:', { email, firstName, lastName, password: '******' });

    // 模拟验证
    if (!email || !password || !firstName || !lastName) {
      console.error('❌ 注册失败: 缺少必填字段');
      return NextResponse.json(
        { 
          success: false, 
          error: '请填写所有必填字段' 
        },
        { status: 400 }
      );
    }

    // 模拟邮箱格式验证
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      console.error('❌ 注册失败: 邮箱格式无效', email);
      return NextResponse.json(
        { 
          success: false, 
          error: '请输入有效的邮箱地址' 
        },
        { status: 400 }
      );
    }

    // 模拟密码长度验证
    if (password.length < 6) {
      console.error('❌ 注册失败: 密码长度不足');
      return NextResponse.json(
        { 
          success: false, 
          error: '密码长度至少6位' 
        },
        { status: 400 }
      );
    }

    // 模拟邮箱已存在检查
    // 这里可以添加一些预设的邮箱进行测试
    const existingEmails = ['test@example.com', 'admin@example.com', 'existing@example.com'];
    if (existingEmails.includes(email.toLowerCase())) {
      console.error('❌ 注册失败: 邮箱已被注册', email);
      return NextResponse.json(
        { 
          success: false, 
          error: '该邮箱已被注册' 
        },
        { status: 400 }
      );
    }

    // 模拟验证码生成
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    console.log('🔑 模拟生成验证码:', verificationCode);
    
    // 模拟邮件发送
    console.log('📧 模拟发送验证邮件到:', email);
    console.log('📧 邮件内容: 验证码为', verificationCode);
    
    // 模拟延迟
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // 模拟成功响应
    console.log('✅ 模拟注册成功:', { email, firstName, lastName });
    
    // 将验证码存储在全局对象中，用于模拟验证
    if (!global.mockVerificationCodes) {
      global.mockVerificationCodes = {};
    }
    global.mockVerificationCodes[email.toLowerCase()] = verificationCode;
    
    return NextResponse.json({
      success: true,
      message: '注册成功！请验证您的邮箱以完成注册。',
      data: {
        userId: `mock-user-${Date.now()}`,
        email: email,
        firstName: firstName,
        lastName: lastName,
        isEmailVerified: false
      }
    }, { status: 201 });
    
  } catch (error) {
    console.error('❌ 模拟注册过程中发生错误:', error);
    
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