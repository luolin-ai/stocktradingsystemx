'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@chakra-ui/react';
import { getUserProfile } from '../utils/api/auth';
import { signIn, signOut, authClient } from '@/lib/auth-client';
import i18n from '@/i18n/config';

// 用户类型定义
export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  membershipType: 'subscription' | 'enterprise' | 'admin';
  membershipStatus: 'active' | 'expired' | 'pending';
  membershipExpiry?: Date;
  companyId?: string;
  companyName?: string;
  isCompanyAdmin?: boolean;
  inviteCode?: string;
  isEmailVerified: boolean;
  lastLogin?: Date;
}

// 公司信息类型定义
export interface CompanyInfo {
  id: string;
  name: string;
  licenseCount: number;
  usedLicenses: number;
  membershipType: 'subscription' | 'enterprise';
  membershipStatus: 'active' | 'expired' | 'pending';
  membershipExpiry?: Date;
}

// 认证上下文类型定义
interface AuthContextType {
  user: AuthUser | null;
  company: CompanyInfo | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<boolean>;
  logout: () => Promise<void>;
  setAuthToken: (token: string, remember?: boolean) => void; // 保留兼容（无实际使用）
  checkMembershipStatus: () => 'active' | 'expired' | 'pending' | 'none';
  isFeatureAccessible: (feature: string) => boolean;
  hasPremiumAccess: () => boolean;
  generateInviteLink: () => string;
  getAvailableLicenses: () => number;
}

// 创建认证上下文
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// 特性访问权限配置
const featureAccessConfig = {
  'basic-analysis': ['subscription', 'enterprise', 'admin'],
  'basic-charts': ['subscription', 'enterprise', 'admin'],
  'market-data': ['subscription', 'enterprise', 'admin'],
  'advanced-analysis': ['subscription', 'enterprise', 'admin'],
  'real-time-data': ['subscription', 'enterprise', 'admin'],
  'multi-device': ['subscription', 'enterprise', 'admin'],
  'ai-assistant': ['enterprise', 'admin'],
  'trading-strategies': ['enterprise', 'admin'],
  'user-management': ['admin'],
  'company-management': ['admin'],
};

// 认证提供者组件
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [company, setCompany] = useState<CompanyInfo | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authToken, setToken] = useState<string | null>(null); // 兼容字段
  
  const router = useRouter();
  const toast = useToast();

  // 初始化：优先通过 better-auth 会话判断，再拉取后端资料
  useEffect(() => {
    const init = async () => {
      try {
        setIsLoading(true);
        const { data: session } = await authClient.getSession();
        if (session?.user?.id) {
          setIsAuthenticated(true);
          await fetchUserProfile();
        } else {
          setIsAuthenticated(false);
          setUser(null);
          setCompany(null);
        }
      } catch (e) {
        setIsAuthenticated(false);
        setUser(null);
        setCompany(null);
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  // 获取用户资料（后端基于 better-auth 会话返回）
  const fetchUserProfile = async (): Promise<AuthUser | null> => {
    try {
      const response = await getUserProfile();
      if (response.success && (response.data as any)?.user) {
        const u = (response.data as any).user;
        const userData: AuthUser = {
          id: u.id,
          email: u.email,
          firstName: u.firstName,
          lastName: u.lastName,
          role: u.role,
          membershipType: u.membershipType || 'subscription',
          membershipStatus: u.membershipStatus || 'pending',
          membershipExpiry: u.membershipExpiry ? new Date(u.membershipExpiry) : undefined,
          companyId: u.companyId,
          companyName: u.companyName,
          isCompanyAdmin: u.isCompanyAdmin,
          inviteCode: u.inviteCode,
          isEmailVerified: !!u.isEmailVerified,
          lastLogin: u.lastLogin ? new Date(u.lastLogin) : undefined
        };
        setUser(userData);
        // 应用用户语言偏好
        const lang = (u?.preferences?.language as string) || localStorage.getItem('language') || 'zh-HK';
        i18n.changeLanguage(lang);
        localStorage.setItem('language', lang);
        // company 信息如需单独接口再补充
        return userData;
      } else {
        setUser(null);
        setCompany(null);
        setIsAuthenticated(false);
        return null;
      }
    } catch (error) {
      setUser(null);
      setCompany(null);
      setIsAuthenticated(false);
      return null;
    }
  };

  // 兼容：无实际使用，仅为不破坏签名
  const setAuthToken = (token: string, remember: boolean = false) => {
    setToken(token);
    if (remember) {
      localStorage.setItem('auth-token', token);
      sessionStorage.removeItem('auth-token');
    } else {
      sessionStorage.setItem('auth-token', token);
      localStorage.removeItem('auth-token');
    }
  };

  // 登录（使用 better-auth 客户端），并在 not found 时尝试迁移
  const handleLogin = async (email: string, password: string, rememberMe: boolean = true) => {
    try {
      const trySignIn = async () => {
        const { error } = await signIn.email({ email, password, rememberMe });
        return error;
      };

      let err = await trySignIn();

      // 放宽：任何首次错误都尝试迁移旧账户，再重试一次
      if (err) {
        try {
          const res = await fetch('/api/auth/migrate-sign-in', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            err = await trySignIn();
          }
        } catch {}
      }

      if (err) {
        toast({ title: '登录失败', description: err.message || '邮箱或密码错误', status: 'error', duration: 3000, isClosable: true });
        return false;
      }

      const freshUser = await fetchUserProfile();
      setIsAuthenticated(true);
      toast({ title: '登录成功', description: '欢迎回来！', status: 'success', duration: 2000, isClosable: true });
      // 根据角色跳转（使用最新资料避免 state 未及时更新）
      const role = freshUser?.role || 'user';
      const targetPath = role === 'admin' ? '/admin/review' : '/innox/dashboard';
      router.push(targetPath);
      return true;
    } catch (e: any) {
      toast({ title: '登录失败', description: e?.message || '服务器错误，请稍后重试', status: 'error', duration: 3000, isClosable: true });
      return false;
    }
  };

  // 登出（使用 better-auth 客户端）
  const handleLogout = async () => {
    try {
      await signOut();
    } catch {}
    setUser(null);
    setCompany(null);
    setIsAuthenticated(false);
    setToken(null);
    localStorage.removeItem('auth-token');
    sessionStorage.removeItem('auth-token');
    router.push('/innox/sign-in');
  };

  // 会员状态
  const checkMembershipStatus = (): 'active' | 'expired' | 'pending' | 'none' => {
    if (!user) return 'none';
    if (user.role === 'admin') return 'active';
    if (user.membershipStatus === 'expired') return 'expired';
    if (user.membershipStatus === 'pending') return 'pending';
    if (user.membershipExpiry && new Date() > user.membershipExpiry) return 'expired';
    if (company) {
      if (company.membershipStatus === 'expired') return 'expired';
      if (company.membershipStatus === 'pending') return 'pending';
      if (company.membershipExpiry && new Date() > company.membershipExpiry) return 'expired';
    }
    return 'active';
  };

  // 功能访问
  const isFeatureAccessible = (feature: string): boolean => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    const membershipStatus = checkMembershipStatus();
    if (membershipStatus !== 'active') return false;
    const allowed = featureAccessConfig[feature as keyof typeof featureAccessConfig];
    return allowed ? allowed.includes(user.membershipType) : false;
  };

  const hasPremiumAccess = (): boolean => {
    if (!user) return false;
    const membershipStatus = checkMembershipStatus();
    if (membershipStatus !== 'active') return false;
    return user.membershipType === 'subscription' || user.membershipType === 'enterprise' || user.role === 'admin';
  };

  const generateInviteLink = (): string => {
    if (!user || !user.inviteCode) return '';
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    return `${baseUrl}/auth/sign-up/default?inviteCode=${user.inviteCode}`;
  };

  const getAvailableLicenses = (): number => {
    if (!company) return 0;
    return Math.max(0, company.licenseCount - company.usedLicenses);
  };

  const contextValue: AuthContextType = {
    user,
    company,
    isAuthenticated,
    isLoading,
    login: handleLogin,
    logout: handleLogout,
    setAuthToken,
    checkMembershipStatus,
    isFeatureAccessible,
    hasPremiumAccess,
    generateInviteLink,
    getAvailableLicenses
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

// 自定义钩子，用于访问认证上下文
export const useAuthContext = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext; 