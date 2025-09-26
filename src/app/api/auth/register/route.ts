import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../backend/middleware/database';
import { UserModel } from '../../../../../backend/models/UserModel';
import { logMonitorEvent } from '../../../../../backend/utils/monitor';
import { getDBStatus } from '../../../../../backend/common/database';
import { sendVerificationEmail } from '../../../../../backend/config/mail';
// 邀请与公司逻辑已移除

async function registerHandler(req: NextRequest) {
  console.log('👤 注册API被调用');
  
  // 检查数据库连接状态
  const dbStatus = getDBStatus();
  console.log('📊 数据库连接状态:', dbStatus);
  
  if (!dbStatus.isConnected) {
    console.error('❌ 数据库未连接，无法注册用户');
    return NextResponse.json(
      { 
        success: false, 
        error: '数据库服务暂不可用，请稍后重试' 
      },
      { status: 503 }
    );
  }
  
  try {
    console.log('🔄 解析注册请求数据...');
    const { email, password, firstName, lastName, companyName, phone } = await req.json();
    console.log('📝 注册数据:', { email, firstName, lastName, companyName, phone, password: '******' });

    // 验证输入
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

    // 需要公司名称与联系电话
    if (!companyName) {
      return NextResponse.json({ success: false, error: '请输入公司名称' }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json({ success: false, error: '请输入联系电话' }, { status: 400 });
    }

    // 验证邮箱格式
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

    // 验证密码长度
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

    // 自注册模式：无需邀请码与公司信息。账号默认待审核。

    console.log('🔍 检查邮箱是否已存在...');
    // 检查邮箱是否已存在
    const existingUser = await UserModel.findOne({ email: email.toLowerCase() }).exec();
    if (existingUser) {
      console.error('❌ 注册失败: 邮箱已被注册', email);
      return NextResponse.json(
        { 
          success: false, 
          error: '该邮箱已被注册' 
        },
        { status: 400 }
      );
    }

    // 创建新用户（待审核）
    const newUser = new UserModel({
      email: email.toLowerCase(),
      password,
      firstName,
      lastName,
      role: 'user',
      membershipType: 'subscription',
      membershipStatus: 'pending',
      isEmailVerified: false,
      companyName,
      phone
    } as any);
    // 自注册模式不生成邀请码

    // 生成邮箱验证码
    const verificationCode = newUser.generateEmailVerificationCode();
    console.log('🔑 生成验证码:', verificationCode);
    
    // 保存用户
    console.log('💾 保存用户到数据库...');
    await newUser.save();

    // 自注册模式无公司授权更新

    // 发送验证邮件
    console.log('📧 发送验证邮件...');
    const emailResult = await sendVerificationEmail(email, verificationCode);
    if (emailResult.success) {
      console.log('✅ 验证邮件发送成功:', emailResult.messageId);
    } else {
      console.error('❌ 验证邮件发送失败:', emailResult.error);
      // 邮件发送失败，但用户已创建，继续处理
    }

    // 记录注册事件
    logMonitorEvent({
      type: 'connection',
      level: 'info',
      message: '用户注册成功',
      data: { email, firstName, lastName }
    });

    console.log('✅ 用户注册成功:', { email, firstName, lastName, userId: newUser._id });

    return NextResponse.json({
      success: true,
      message: '注册成功！请验证邮箱并等待管理员审核通过后再登录。',
      data: {
        userId: newUser._id,
        email: newUser.email,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        membershipType: newUser.membershipType,
        membershipStatus: newUser.membershipStatus,
        companyName: newUser.companyName,
        phone: newUser.phone,
        isEmailVerified: newUser.isEmailVerified
      }
    }, { status: 201 });

  } catch (error) {
    console.error('❌ 注册过程中发生错误:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '注册失败',
      data: { error: error instanceof Error ? error.message : '未知错误' }
    });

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

// 生成唯一邀请码（与初始化脚本一致逻辑）
async function generateUniqueInviteCode(): Promise<string> {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const createCode = () => Array.from({ length: 8 }).map(() => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
  for (let i = 0; i < 20; i += 1) {
    const code = createCode();
    const exists = await UserModel.findOne({ inviteCode: code }).lean();
    if (!exists) return code;
  }
  return `USR-${Date.now().toString(36).toUpperCase()}`;
}

export const POST = withDatabaseAndHealthCheck(registerHandler); 