import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../../backend/middleware/database';
import { UserModel } from '../../../../../../backend/models/UserModel';
import { logMonitorEvent } from '../../../../../../backend/utils/monitor';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

/**
 * 管理员获取用户列表API
 * 此API仅限管理员使用，用于获取系统中的所有用户
 */
async function getUsersHandler(req: NextRequest) {
  try {
    console.log('👑 管理员获取用户列表API被调用');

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

    // 获取查询参数
    const url = new URL(req.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    const search = url.searchParams.get('search') || '';
    const membershipType = url.searchParams.get('membershipType') || '';
    const membershipStatus = url.searchParams.get('membershipStatus') || '';
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';

    // 构建查询条件
    const query: any = {};
    
    if (search) {
      query.$or = [
        { email: { $regex: search, $options: 'i' } },
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (membershipType) {
      query.membershipType = membershipType;
    }
    
    if (membershipStatus) {
      query.membershipStatus = membershipStatus;
    }

    // 计算总数
    const total = await UserModel.countDocuments(query);

    // 获取用户列表
    const users = await UserModel.find(query)
      .select('-password')
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    // 记录事件
    logMonitorEvent({
      type: 'admin',
      level: 'info',
      message: '管理员获取用户列表',
      data: { 
        adminId: decoded.userId,
        page,
        limit,
        total,
        filters: { search, membershipType, membershipStatus }
      }
    });

    console.log('✅ 获取用户列表成功:', {
      page,
      limit,
      total,
      count: users.length
    });

    return NextResponse.json({
      success: true,
      data: {
        users: users.map(user => ({
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          membershipType: user.membershipType,
          membershipStatus: user.membershipStatus,
          membershipExpiry: user.membershipExpiry,
          trialStartDate: (user as any).trialStartDate ?? null,
          trialEndDate: (user as any).trialEndDate ?? null,
          isEmailVerified: user.isEmailVerified,
          lastLogin: (user as any).lastLogin ?? user.lastLoginAt ?? null,
          createdAt: user.createdAt
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('❌ 获取用户列表失败:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '管理员获取用户列表失败',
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

export const GET = withDatabaseAndHealthCheck(getUsersHandler); 