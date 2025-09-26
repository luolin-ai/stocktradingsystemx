import { VALIDATION_CONFIG } from '../config/constants';

// 验证规则
export const validationRules = {
  email: {
    required: true,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    maxLength: VALIDATION_CONFIG.EMAIL_MAX_LENGTH,
    message: '请输入有效的邮箱地址'
  },
  
  password: {
    required: true,
    minLength: VALIDATION_CONFIG.PASSWORD_MIN_LENGTH,
    maxLength: VALIDATION_CONFIG.PASSWORD_MAX_LENGTH,
    pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{6,}$/,
    message: '密码必须包含大小写字母和数字，长度至少6位'
  },
  
  firstName: {
    required: true,
    maxLength: VALIDATION_CONFIG.NAME_MAX_LENGTH,
    pattern: /^[a-zA-Z\u4e00-\u9fa5\s]+$/,
    message: '请输入有效的姓名'
  },
  
  lastName: {
    required: true,
    maxLength: VALIDATION_CONFIG.NAME_MAX_LENGTH,
    pattern: /^[a-zA-Z\u4e00-\u9fa5\s]+$/,
    message: '请输入有效的姓名'
  },
  
  bio: {
    maxLength: VALIDATION_CONFIG.BIO_MAX_LENGTH,
    message: '个人简介不能超过500个字符'
  }
};

// 验证函数
export const validateField = (value: string, rule: any): { isValid: boolean; message?: string } => {
  // 必填验证
  if (rule.required && (!value || value.trim() === '')) {
    return { isValid: false, message: `${rule.message || '此字段为必填项'}` };
  }
  
  // 长度验证
  if (rule.minLength && value.length < rule.minLength) {
    return { isValid: false, message: `最少需要 ${rule.minLength} 个字符` };
  }
  
  if (rule.maxLength && value.length > rule.maxLength) {
    return { isValid: false, message: `最多允许 ${rule.maxLength} 个字符` };
  }
  
  // 模式验证
  if (rule.pattern && !rule.pattern.test(value)) {
    return { isValid: false, message: rule.message };
  }
  
  return { isValid: true };
};

// 验证注册数据
export const validateRegisterData = (data: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}) => {
  const errors: Record<string, string> = {};
  
  // 验证邮箱
  const emailValidation = validateField(data.email, validationRules.email);
  if (!emailValidation.isValid) {
    errors.email = emailValidation.message!;
  }
  
  // 验证密码
  const passwordValidation = validateField(data.password, validationRules.password);
  if (!passwordValidation.isValid) {
    errors.password = passwordValidation.message!;
  }
  
  // 验证姓名
  const firstNameValidation = validateField(data.firstName, validationRules.firstName);
  if (!firstNameValidation.isValid) {
    errors.firstName = firstNameValidation.message!;
  }
  
  const lastNameValidation = validateField(data.lastName, validationRules.lastName);
  if (!lastNameValidation.isValid) {
    errors.lastName = lastNameValidation.message!;
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

// 验证登录数据
export const validateLoginData = (data: {
  email: string;
  password: string;
}) => {
  const errors: Record<string, string> = {};
  
  // 验证邮箱
  const emailValidation = validateField(data.email, validationRules.email);
  if (!emailValidation.isValid) {
    errors.email = emailValidation.message!;
  }
  
  // 验证密码
  if (!data.password || data.password.trim() === '') {
    errors.password = '请输入密码';
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

// 验证密码重置数据
export const validatePasswordResetData = (data: {
  token: string;
  newPassword: string;
}) => {
  const errors: Record<string, string> = {};
  
  // 验证令牌
  if (!data.token || data.token.trim() === '') {
    errors.token = '重置令牌无效';
  }
  
  // 验证新密码
  const passwordValidation = validateField(data.newPassword, validationRules.password);
  if (!passwordValidation.isValid) {
    errors.newPassword = passwordValidation.message!;
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

// 验证用户更新数据
export const validateUserUpdateData = (data: {
  firstName?: string;
  lastName?: string;
  bio?: string;
}) => {
  const errors: Record<string, string> = {};
  
  // 验证姓名
  if (data.firstName) {
    const firstNameValidation = validateField(data.firstName, validationRules.firstName);
    if (!firstNameValidation.isValid) {
      errors.firstName = firstNameValidation.message!;
    }
  }
  
  if (data.lastName) {
    const lastNameValidation = validateField(data.lastName, validationRules.lastName);
    if (!lastNameValidation.isValid) {
      errors.lastName = lastNameValidation.message!;
    }
  }
  
  // 验证个人简介
  if (data.bio) {
    const bioValidation = validateField(data.bio, validationRules.bio);
    if (!bioValidation.isValid) {
      errors.bio = bioValidation.message!;
    }
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

// 清理输入数据
export const sanitizeInput = (input: string): string => {
  return input
    .trim()
    .replace(/[<>]/g, '') // 移除潜在的 HTML 标签
    .replace(/javascript:/gi, '') // 移除 JavaScript 协议
    .replace(/on\w+=/gi, ''); // 移除事件处理器
};

// 验证 JWT 令牌格式
export const validateJWTFormat = (token: string): boolean => {
  const jwtPattern = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/;
  return jwtPattern.test(token);
};

// 验证邮箱格式
export const validateEmailFormat = (email: string): boolean => {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailPattern.test(email);
};

// 验证密码强度
export const validatePasswordStrength = (password: string): {
  isValid: boolean;
  score: number;
  feedback: string[];
} => {
  const feedback: string[] = [];
  let score = 0;
  
  // 长度检查
  if (password.length >= 8) {
    score += 1;
  } else {
    feedback.push('密码长度至少8位');
  }
  
  // 包含小写字母
  if (/[a-z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('包含小写字母');
  }
  
  // 包含大写字母
  if (/[A-Z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('包含大写字母');
  }
  
  // 包含数字
  if (/\d/.test(password)) {
    score += 1;
  } else {
    feedback.push('包含数字');
  }
  
  // 包含特殊字符
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    score += 1;
  } else {
    feedback.push('包含特殊字符');
  }
  
  return {
    isValid: score >= 3,
    score,
    feedback
  };
}; 