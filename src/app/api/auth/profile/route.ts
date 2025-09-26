import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../backend/middleware/database';
import { UserModel } from '../../../../../backend/models/UserModel';
import { requireUserId } from '../../../../../backend/auth/verify';
import { authUserSessionFromReq } from '../../../../../backend/auth/verify';

// 获取用户资料
async function getProfileHandler(req: NextRequest) {
  try {
    console.log('👤 获取用户资料API被调用');

    // 从会话读取用户（包含 email、role）
    const sessionUser = await authUserSessionFromReq(req);
    const email = sessionUser.email;

    // 1) 优先通过邮箱查询，避免唯一索引冲突
    let user = await (UserModel as any).findOne({ email });

    if (!user) {
      // 若不存在，则依据 Better Auth 会话信息创建桥接用户（不设置 _id）
      const isAdminEmail = email === (process.env.INIT_ADMIN_EMAIL || 'admin@example.com');
      const name = (sessionUser as any).name || '';
      const [firstNameRaw = '', lastNameRaw = ''] = String(name).trim().split(' ');
      const firstName = firstNameRaw || 'User';
      const lastName = lastNameRaw || 'Default';
      const placeholderPassword = 'TEMP_PLACEHOLDER_PASSWORD__DO_NOT_USE';

      const doc = new (UserModel as any)({
        email,
        password: placeholderPassword,
        firstName,
        lastName,
        role: isAdminEmail ? 'admin' : 'user',
        isEmailVerified: true,
        membershipType: isAdminEmail ? 'admin' : 'subscription',
        membershipStatus: isAdminEmail ? 'active' : 'pending',
        _skipPasswordHashing: true,
      });
      await doc.save({ validateBeforeSave: false });
      user = doc as any;
    } else {
      // 已存在：若为默认管理员邮箱但角色不是 admin，则自动提升
      const isAdminEmail = String(user.email) === (process.env.INIT_ADMIN_EMAIL || 'admin@example.com');
      if (isAdminEmail && user.role !== 'admin') {
        (user as any)._skipPasswordHashing = true;
        user.role = 'admin';
        (user as any).membershipType = 'admin';
        (user as any).membershipStatus = 'active';
        await (user as any).save({ validateBeforeSave: false });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
          membershipType: user.membershipType,
          membershipStatus: user.membershipStatus,
          membershipExpiry: user.membershipExpiry,
          lastLogin: (user as any).lastLoginAt,
          createdAt: (user as any).createdAt,
          updatedAt: (user as any).updatedAt,
          companyId: (user as any).companyId,
          companyName: (user as any).companyName,
          isCompanyAdmin: (user as any).isCompanyAdmin,
          inviteCode: (user as any).inviteCode,
          phone: (user as any).phone
        }
      }
    });
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (/Unauthorized/.test(msg)) return NextResponse.json({ success: false, error: '未授权' }, { status: 401 });
    console.error('❌ 获取用户资料失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误，请稍后重试' }, { status: 500 });
  }
}

// 更新用户资料
async function updateProfileHandler(req: NextRequest) {
  try {
    console.log('👤 更新用户资料API被调用');

    const userId = await requireUserId(req);
    // 允许用邮箱匹配当前用户（更稳妥：再次读取会话邮箱）
    const sessionUser = await authUserSessionFromReq(req);
    const email = sessionUser.email;

    let user = await (UserModel as any).findOne({ email });
    if (!user) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    const updateData = await req.json();

    if (typeof updateData.firstName === 'string') user.firstName = updateData.firstName;
    if (typeof updateData.lastName === 'string') user.lastName = updateData.lastName;
    if (typeof updateData.companyName === 'string') (user as any).companyName = updateData.companyName;
    // 兼容两种写法：phone 在根级或在 profile.phone
    const phone = typeof updateData.phone === 'string' ? updateData.phone : (updateData.profile?.phone ?? undefined);
    if (typeof phone === 'string') (user as any).phone = phone;

    (user as any)._skipPasswordHashing = true;
    await (user as any).save({ validateBeforeSave: false });

    return NextResponse.json({
      success: true,
      message: '资料更新成功',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
          membershipType: user.membershipType,
          membershipStatus: user.membershipStatus,
          companyId: (user as any).companyId,
          companyName: (user as any).companyName,
          isCompanyAdmin: (user as any).isCompanyAdmin,
          inviteCode: (user as any).inviteCode,
          phone: (user as any).phone
        }
      }
    });
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (/Unauthorized/.test(msg)) return NextResponse.json({ success: false, error: '未授权' }, { status: 401 });
    console.error('❌ 更新用户资料失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误，请稍后重试' }, { status: 500 });
  }
}

export const GET = withDatabaseAndHealthCheck(getProfileHandler);
export const PUT = withDatabaseAndHealthCheck(updateProfileHandler); 