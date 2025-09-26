import { GET, POST, PUT } from './request';

// 用户类型定义
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  membershipType: 'subscription' | 'enterprise' | 'admin';
  membershipStatus: 'active' | 'expired' | 'pending';
  membershipExpiry?: string;
  companyId?: string;
  companyName?: string;
  isCompanyAdmin?: boolean;
  inviteCode?: string;
  isEmailVerified: boolean;
  lastLogin?: string;
  createTime: string;
  phone?: string;
}

// 登录响应类型
export interface LoginResponse {
  user: User;
  token: string;
  refreshToken: string;
}

// 注册请求类型
export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

// 登录请求类型
export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

// 邮箱验证请求类型
export interface VerifyEmailRequest {
  code: string;
}

// 忘记密码请求类型
export interface ForgotPasswordRequest {
  email: string;
}

// 重置密码请求类型
export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

// 用户资料更新类型
export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  profile?: {
    bio?: string;
    phone?: string;
    preferences?: {
      language?: string;
      timezone?: string;
      theme?: string;
    };
  };
  tradingSettings?: {
    defaultTimeframe?: string;
    riskLevel?: string;
    maxPositionSize?: number;
  };
}

// 认证API函数

/**
 * 用户注册
 */
export const register = (data: RegisterRequest) => {
  console.log('调用注册API函数，准备发送请求到 /api/auth/register');
  return POST<{ userId: string; email: string; firstName: string; lastName: string; isEmailVerified: boolean }>(
    '/api/auth/register',
    data,
    { 
      showSuccess: true,
      showError: true
    }
  ).then(response => {
    console.log('注册API返回结果:', response);
    return response;
  }).catch(error => {
    console.error('注册API调用失败:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '网络错误，请稍后重试'
    };
  });
};

/**
 * 用户登录
 */
export const login = (data: LoginRequest) =>
  POST<LoginResponse>('/api/auth/login', data, { showSuccess: true });

/**
 * 邮箱验证
 */
export const verifyEmail = (data: VerifyEmailRequest) =>
  POST<{ message: string }>('/api/auth/verify-email', data, { showSuccess: true });

/**
 * 忘记密码
 */
export const forgotPassword = (data: ForgotPasswordRequest) =>
  POST<{ message: string }>('/api/auth/forgot-password', data, { showSuccess: true });

/**
 * 重置密码
 */
export const resetPassword = (data: ResetPasswordRequest) =>
  POST<{ message: string }>('/api/auth/reset-password', data, { showSuccess: true });

/**
 * 用户登出
 */
export const logout = () =>
  POST<{ message: string }>('/api/auth/logout', {}, { showSuccess: true });

/**
 * 获取用户资料
 */
export const getUserProfile = () =>
  GET<{ user: User }>('/api/auth/profile');

/**
 * 更新用户资料
 */
export const updateUserProfile = (data: UpdateProfileRequest) =>
  PUT<{ user: User }>('/api/auth/profile', data, { showSuccess: true });

/**
 * 检查用户是否已登录
 */
export const checkAuthStatus = () =>
  GET<{ user: User }>('/api/auth/profile', {}, { showError: false });

/**
 * 刷新令牌
 */
export const refreshToken = () =>
  POST<{ token: string; refreshToken: string }>('/api/auth/refresh-token');

/**
 * 发送验证码
 */
export const sendVerificationCode = (email: string) =>
  POST<{ message: string }>('/api/auth/send-verification-code', { email }, { showSuccess: true });

/**
 * 重新发送验证邮件
 */
export const resendVerificationEmail = (email: string) =>
  POST<{ message: string }>('/api/auth/resend-verification-email', { email }, { showSuccess: true });

/**
 * 更新密码
 */
export const updatePassword = (data: { oldPassword: string; newPassword: string }) =>
  POST<{ message: string }>('/api/auth/update-password', data, { showSuccess: true });

/**
 * 删除账户
 */
export const deleteAccount = (data: { password: string }) =>
  POST<{ message: string }>('/api/auth/delete-account', data, { showSuccess: true });

/**
 * 获取用户统计信息
 */
export const getUserStats = () =>
  GET<{
    totalTrades: number;
    totalProfit: number;
    winRate: number;
    averageReturn: number;
  }>('/api/auth/stats');

/**
 * 更新通知设置
 */
export const updateNotificationSettings = (data: {
  emailNotifications: boolean;
  pushNotifications: boolean;
  tradingAlerts: boolean;
}) =>
  PUT<{ message: string }>('/api/auth/notification-settings', data, { showSuccess: true });

/**
 * 获取用户活动日志
 */
export const getUserActivityLog = (params?: { page?: number; limit?: number }) =>
  GET<{
    activities: Array<{
      id: string;
      type: string;
      description: string;
      timestamp: string;
    }>;
    total: number;
    page: number;
    limit: number;
  }>('/api/auth/activity-log', params);

/**
 * 导出用户数据
 */
export const exportUserData = () =>
  GET<{ downloadUrl: string }>('/api/auth/export-data');

/**
 * 导入用户数据
 */
export const importUserData = (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  
  return POST<{ message: string }>('/api/auth/import-data', formData, {
    showSuccess: true,
    headers: {
      // 不设置Content-Type，让浏览器自动设置multipart/form-data
    }
  });
}; 