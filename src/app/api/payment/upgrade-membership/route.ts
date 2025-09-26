import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../backend/middleware/database';
import { UserModel } from '../../../../../backend/models/UserModel';
import { logMonitorEvent } from '../../../../../backend/utils/monitor';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

/**
 * 处理会员升级的API
 * 接收支付信息，更新用户会员状态
 */
async function upgradeUserMembershipHandler(req: NextRequest) {
  try {
    console.log('💰 会员升级API被调用');

    // 验证用户权限
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.error('❌ 未授权访问: 缺少认证令牌');
      return NextResponse.json(
        { 
          success: false, 
          error: '未授权访问' 
        },
        { status: 401 }
      );
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    
    try {
      decoded = jwt.verify(token, JWT_SECRET) as { userId: string; email: string; role: string };
    } catch (error) {
      console.error('❌ 令牌验证失败:', error);
      return NextResponse.json(
        { 
          success: false, 
          error: '无效的认证令牌' 
        },
        { status: 401 }
      );
    }

    // 解析请求数据
    const { membershipType, paymentMethod, amount } = await req.json();

    // 验证输入
    if (!membershipType || !paymentMethod || !amount) {
      console.error('❌ 升级失败: 缺少必填字段');
      return NextResponse.json(
        { 
          success: false, 
          error: '会员类型、支付方式和金额不能为空' 
        },
        { status: 400 }
      );
    }

    // 验证会员类型
    const validMembershipTypes = ['member', 'subscription'];
    if (!validMembershipTypes.includes(membershipType)) {
      console.error('❌ 升级失败: 无效的会员类型', membershipType);
      return NextResponse.json(
        { 
          success: false, 
          error: '无效的会员类型' 
        },
        { status: 400 }
      );
    }

    // 验证金额
    const expectedAmount = membershipType === 'member' ? 299 : 2988;
    if (amount !== expectedAmount) {
      console.error('❌ 升级失败: 金额不匹配', { expected: expectedAmount, received: amount });
      return NextResponse.json(
        { 
          success: false, 
          error: '支付金额不正确' 
        },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await UserModel.findById(decoded.userId);
    if (!user) {
      console.error('❌ 升级失败: 用户不存在', decoded.userId);
      return NextResponse.json(
        { 
          success: false, 
          error: '用户不存在' 
        },
        { status: 404 }
      );
    }

    // 检查用户是否已经是该会员类型或更高级别
    if (
      (membershipType === 'member' && user.membershipType === 'subscription') ||
      (user.membershipType === membershipType && user.membershipStatus === 'active')
    ) {
      console.error('❌ 升级失败: 用户已经是该会员类型或更高级别', {
        userId: user._id,
        currentType: user.membershipType,
        requestedType: membershipType
      });
      
      return NextResponse.json(
        { 
          success: false, 
          error: '您已经是该会员类型或更高级别' 
        },
        { status: 400 }
      );
    }

    // 更新用户会员信息
    user.membershipType = membershipType;
    user.membershipStatus = 'active';
    
    // 设置会员过期时间
    const now = new Date();
    const expiryDate = new Date();
    
    if (membershipType === 'member') {
      // 会员账户有效期30天
      expiryDate.setDate(now.getDate() + 30);
    } else if (membershipType === 'subscription') {
      // 订阅账户有效期365天
      expiryDate.setDate(now.getDate() + 365);
    }
    
    user.membershipExpiry = expiryDate;

    // 记录支付信息
    const paymentRecord = {
      paymentMethod,
      amount,
      timestamp: now,
      membershipType,
      expiryDate
    };

    // 如果用户没有支付历史记录字段，创建一个
    if (!user.paymentHistory) {
      user.paymentHistory = [];
    }
    
    // 添加支付记录
    user.paymentHistory.push(paymentRecord);

    // 保存更新
    await user.save();

    // 记录事件
    logMonitorEvent({
      type: 'payment',
      level: 'info',
      message: '用户升级会员',
      data: { 
        userId: user._id,
        membershipType,
        paymentMethod,
        amount,
        expiryDate
      }
    });

    console.log('✅ 用户会员升级成功:', {
      userId: user._id,
      membershipType,
      expiryDate
    });

    return NextResponse.json({
      success: true,
      message: '会员升级成功',
      data: {
        userId: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        membershipType: user.membershipType,
        membershipStatus: user.membershipStatus,
        membershipExpiry: user.membershipExpiry
      }
    });

  } catch (error) {
    console.error('❌ 会员升级失败:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '会员升级失败',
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

export const POST = withDatabaseAndHealthCheck(upgradeUserMembershipHandler); 