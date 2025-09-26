import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { logMonitorEvent } from '../../../../../../backend/utils/monitor';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

/**
 * 管理员更新用户会员等级API
 * 此API仅限管理员使用，用于手动更新用户的会员等级
 */
async function updateUserMembershipHandler(req: NextRequest) {
  try {
    console.log('👑 管理员更新用户会员等级API被调用');

    // 验证管理员权限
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
      decoded = jwt.verify(token, JWT_SECRET) as { userId: string; role: string };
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

    // 检查是否为管理员
    if (decoded.role !== 'admin') {
      console.error('❌ 权限不足: 非管理员用户');
      return NextResponse.json(
        { 
          success: false, 
          error: '权限不足，仅限管理员使用' 
        },
        { status: 403 }
      );
    }

    // 解析请求数据
    const { 
      userId, 
      membershipType, 
      membershipStatus, 
      membershipExpiry 
    } = await req.json();

    // 验证输入
    if (!userId || !membershipType || !membershipStatus) {
      console.error('❌ 更新失败: 缺少必填字段');
      return NextResponse.json(
        { 
          success: false, 
          error: '用户ID、会员类型和会员状态不能为空' 
        },
        { status: 400 }
      );
    }

    // 验证会员类型
    const validMembershipTypes = ['trial', 'member', 'subscription', 'admin'];
    if (!validMembershipTypes.includes(membershipType)) {
      console.error('❌ 更新失败: 无效的会员类型', membershipType);
      return NextResponse.json(
        { 
          success: false, 
          error: '无效的会员类型' 
        },
        { status: 400 }
      );
    }

    // 验证会员状态
    const validMembershipStatuses = ['active', 'expired', 'pending'];
    if (!validMembershipStatuses.includes(membershipStatus)) {
      console.error('❌ 更新失败: 无效的会员状态', membershipStatus);
      return NextResponse.json(
        { 
          success: false, 
          error: '无效的会员状态' 
        },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await UserModel.findById(userId);
    if (!user) {
      console.error('❌ 更新失败: 用户不存在', userId);
      return NextResponse.json(
        { 
          success: false, 
          error: '用户不存在' 
        },
        { status: 404 }
      );
    }

    // 更新用户会员信息
    user.membershipType = membershipType;
    user.membershipStatus = membershipStatus;
    
    // 如果提供了会员过期时间，则更新
    if (membershipExpiry) {
      user.membershipExpiry = new Date(membershipExpiry);
    }

    // 如果是试用账户，设置试用期
    if (membershipType === 'trial') {
      user.trialStartDate = new Date();
      const trialEndDate = new Date();
      trialEndDate.setDate(trialEndDate.getDate() + 14); // 14天试用期
      user.trialEndDate = trialEndDate;
      
      if (!membershipExpiry) {
        user.membershipExpiry = trialEndDate;
      }
    }

    // 保存更新
    await user.save();

    // 记录事件
    logMonitorEvent({
      type: 'admin',
      level: 'info',
      message: '管理员更新用户会员等级',
      data: { 
        adminId: decoded.userId,
        userId: user._id,
        membershipType,
        membershipStatus,
        membershipExpiry: user.membershipExpiry
      }
    });

    console.log('✅ 用户会员等级更新成功:', {
      userId: user._id,
      membershipType,
      membershipStatus,
      membershipExpiry: user.membershipExpiry
    });

    return NextResponse.json({
      success: true,
      message: '用户会员等级更新成功',
      data: {
        userId: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        membershipType: user.membershipType,
        membershipStatus: user.membershipStatus,
        membershipExpiry: user.membershipExpiry,
        trialStartDate: user.trialStartDate,
        trialEndDate: user.trialEndDate
      }
    });

  } catch (error) {
    console.error('❌ 更新用户会员等级失败:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '管理员更新用户会员等级失败',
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

export const PUT = withDatabaseAndHealthCheck(updateUserMembershipHandler); 