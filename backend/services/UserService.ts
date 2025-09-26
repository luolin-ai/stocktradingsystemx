import { UserModel } from '../models/UserModel';
import type { IUser } from '../models/User';
import { sendVerificationEmail, sendPasswordResetEmail } from '../config/mail';
import { logMonitorEvent } from '../utils/monitor';
import { dbUtils } from '../utils/database';

// 在本文件内定义所需的类型，避免跨模块未导出类型带来的编译问题
export type CreateUserParams = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: 'user' | 'admin';
};

export type UserLoginParams = {
  email: string;
  password: string;
};

export type UserLoginResponse = {
  user: any;
  token: string;
  refreshToken: string;
};

export type UpdateUserParams = Partial<{
  firstName: string;
  lastName: string;
  membershipType: 'subscription' | 'enterprise' | 'admin';
  membershipStatus: 'active' | 'expired' | 'pending';
  membershipExpiry: Date;
  companyId: string;
  companyName: string;
  isCompanyAdmin: boolean;
}>;

// 用户服务类
export class UserService {
  
  // 创建用户
  async createUser(params: CreateUserParams): Promise<{ success: boolean; user?: IUser; error?: string }> {
    try {
      // 检查邮箱是否已存在
      const existingUser = await UserModel.findOne({ email: params.email });
      if (existingUser) {
        return {
          success: false,
          error: '邮箱已被注册'
        };
      }

      // 创建新用户
      const user = new (UserModel as any)({
        email: params.email,
        password: params.password,
        firstName: params.firstName,
        lastName: params.lastName,
        role: params.role || 'user'
      });

      // 生成邮箱验证码
      const verificationCode = (user as any).generateEmailVerificationCode();
      
      // 保存用户
      await user.save();

      // 发送验证邮件
      try {
        await sendVerificationEmail(user.email, verificationCode);
      } catch (emailError) {
        console.warn('发送验证邮件失败:', emailError);
        // 不阻止用户注册，但记录错误
      }

      logMonitorEvent({
        type: 'connection',
        level: 'info',
        message: '新用户注册',
        data: { email: user.email, role: user.role }
      });

      return {
        success: true,
        user: (user as any).toObject()
      };

    } catch (error) {
      console.error('创建用户失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '创建用户失败'
      };
    }
  }

  // 用户登录
  async loginUser(params: UserLoginParams): Promise<{ success: boolean; data?: UserLoginResponse; error?: string }> {
    try {
      // 查找用户
      const user = await (UserModel as any).findOne({ email: params.email }).select('+password');
      if (!user) {
        return {
          success: false,
          error: '邮箱或密码错误'
        };
      }

      // 验证密码
      const isPasswordValid = await (user as any).comparePassword(params.password);
      if (!isPasswordValid) {
        return {
          success: false,
          error: '邮箱或密码错误'
        };
      }

      // 检查邮箱验证状态
      if (!user.isEmailVerified) {
        return {
          success: false,
          error: '请先验证邮箱'
        };
      }

      // 更新最后登录时间
      (user as any).updateLastLogin?.();
      await user.save();

      // 生成令牌
      const token = (user as any).generateAuthToken?.();
      const refreshToken = (user as any).generateRefreshToken?.();

      logMonitorEvent({
        type: 'connection',
        level: 'info',
        message: '用户登录',
        data: { email: user.email, role: user.role }
      });

      return {
        success: true,
        data: {
          user: (user as any).toObject(),
          token,
          refreshToken
        }
      };

    } catch (error) {
      console.error('用户登录失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '登录失败'
      };
    }
  }

  // 验证邮箱
  async verifyEmail(code: string): Promise<{ success: boolean; error?: string }> {
    try {
      const user = await (UserModel as any).findByVerificationCode(code);
      if (!user) {
        return {
          success: false,
          error: '验证码无效或已过期'
        };
      }

      user.isEmailVerified = true;
      user.emailVerificationCode = undefined;
      await user.save();

      logMonitorEvent({
        type: 'connection',
        level: 'info',
        message: '邮箱验证成功',
        data: { email: user.email }
      });

      return { success: true };

    } catch (error) {
      console.error('邮箱验证失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '邮箱验证失败'
      };
    }
  }

  // 重新发送验证邮件
  async resendVerificationEmail(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      const user = await (UserModel as any).findOne({ email });
      if (!user) {
        return {
          success: false,
          error: '用户不存在'
        };
      }

      if (user.isEmailVerified) {
        return {
          success: false,
          error: '邮箱已验证'
        };
      }

      // 生成新的验证码
      const verificationCode = (user as any).generateEmailVerificationCode();
      await user.save();

      // 发送验证邮件
      await sendVerificationEmail(user.email, verificationCode);

      return { success: true };

    } catch (error) {
      console.error('重新发送验证邮件失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '发送验证邮件失败'
      };
    }
  }

  // 忘记密码
  async forgotPassword(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      const user = await (UserModel as any).findOne({ email });
      if (!user) {
        return {
          success: false,
          error: '用户不存在'
        };
      }

      // 生成重置令牌
      const resetToken = (user as any).generatePasswordResetToken();
      await user.save();

      // 发送重置邮件
      await sendPasswordResetEmail(user.email, resetToken);

      return { success: true };

    } catch (error) {
      console.error('忘记密码处理失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '处理失败'
      };
    }
  }

  // 重置密码
  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    try {
      const user = await (UserModel as any).findByResetToken(token);
      if (!user) {
        return {
          success: false,
          error: '重置令牌无效或已过期'
        };
      }

      // 更新密码
      user.password = newPassword;
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save();

      return { success: true };

    } catch (error) {
      console.error('重置密码失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '重置密码失败'
      };
    }
  }

  // 更新用户信息
  async updateUser(userId: string, params: UpdateUserParams): Promise<{ success: boolean; user?: IUser; error?: string }> {
    try {
      const user = await (UserModel as any).findById(userId);
      if (!user) {
        return {
          success: false,
          error: '用户不存在'
        };
      }

      // 更新字段
      Object.assign(user, params);
      await user.save();

      return {
        success: true,
        user: (user as any).toObject()
      };

    } catch (error) {
      console.error('更新用户信息失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '更新失败'
      };
    }
  }

  // 获取用户信息
  async getUserById(userId: string): Promise<{ success: boolean; user?: IUser; error?: string }> {
    try {
      const user = await (UserModel as any).findById(userId);
      if (!user) {
        return {
          success: false,
        	  error: '用户不存在'
        };
      }

      return {
        success: true,
        user: (user as any).toObject()
      };

    } catch (error) {
      console.error('获取用户信息失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取用户信息失败'
      };
    }
  }

  // 获取用户列表（管理员功能）
  async getUsers(page: number = 1, limit: number = 10, filters: any = {}): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const result = await dbUtils.findPaginated<IUser>(
        'users',
        filters,
        { page, limit, sort: { createTime: -1 } }
      );

      return {
        success: true,
        data: result.data
      };

    } catch (error) {
      console.error('获取用户列表失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取用户列表失败'
      };
    }
  }

  // 删除用户（管理员功能）
  async deleteUser(userId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const result = await dbUtils.deleteOne('users', { _id: userId } as any);
      
      if (result.success && (result.data as any)?.deletedCount > 0) {
        return { success: true };
      } else {
        return {
          success: false,
          error: '用户不存在或删除失败'
        };
      }

    } catch (error) {
      console.error('删除用户失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '删除用户失败'
      };
    }
  }

  // 添加会话
  async addSession(userId: string, sessionData: { sessionId: string; device?: string; ip?: string }): Promise<{ success: boolean; error?: string }> {
    try {
      const user = await (UserModel as any).findById(userId);
      if (!user) {
        return {
          success: false,
          error: '用户不存在'
        };
      }

      (user as any).addSession?.(sessionData);
      await user.save();

      return { success: true };

    } catch (error) {
      console.error('添加会话失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '添加会话失败'
      };
    }
  }

  // 移除会话
  async removeSession(userId: string, sessionId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const user = await (UserModel as any).findById(userId);
      if (!user) {
        return {
          success: false,
          error: '用户不存在'
        };
      }

      (user as any).removeSession?.(sessionId);
      await user.save();

      return { success: true };

    } catch (error) {
      console.error('移除会话失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '移除会话失败'
      };
    }
  }

  // 验证令牌
  async verifyToken(token: string): Promise<{ success: boolean; user?: IUser; error?: string }> {
    try {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret');
      
      const user = await (UserModel as any).findById((decoded as any).userId);
      if (!user) {
        return {
          success: false,
          error: '用户不存在'
        };
      }

      return {
        success: true,
        user: (user as any).toObject()
      };

    } catch (error) {
      return {
        success: false,
        error: '令牌无效'
      };
    }
  }
}

// 创建全局用户服务实例
export const userService = new UserService();

// 导出类型
export type { IUser }; 