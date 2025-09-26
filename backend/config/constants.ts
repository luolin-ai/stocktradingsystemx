// 用户角色枚举
export enum UserRoleEnum {
  USER = 'user',
  ADMIN = 'admin',
  MODERATOR = 'moderator'
}

// 交易状态枚举
export enum TradeStatusEnum {
  PENDING = 'pending',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  FAILED = 'failed'
}

// 交易方向枚举
export enum TradeSideEnum {
  BUY = 'buy',
  SELL = 'sell'
}

// 集合名称
export const UserCollectionName = 'users';
export const TradingDataCollectionName = 'trading_data';
export const SessionCollectionName = 'sessions';

// JWT 配置
export const JWT_CONFIG = {
  ACCESS_TOKEN_EXPIRES_IN: '24h',
  REFRESH_TOKEN_EXPIRES_IN: '7d',
  EMAIL_VERIFICATION_EXPIRES_IN: '1h',
  PASSWORD_RESET_EXPIRES_IN: '1h'
};

// 邮件配置
export const EMAIL_CONFIG = {
  VERIFICATION_SUBJECT: 'INNOX Trading - 邮箱验证',
  PASSWORD_RESET_SUBJECT: 'INNOX Trading - 密码重置',
  FROM_NAME: 'INNOX Trading System',
  FROM_EMAIL: process.env.MY_MAIL || 'noreply@innox.com'
};

// 验证配置
export const VALIDATION_CONFIG = {
  PASSWORD_MIN_LENGTH: 6,
  PASSWORD_MAX_LENGTH: 128,
  EMAIL_MAX_LENGTH: 254,
  NAME_MAX_LENGTH: 50,
  BIO_MAX_LENGTH: 500
};

// 分页配置
export const PAGINATION_CONFIG = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 10,
  MAX_LIMIT: 100
};

// 安全配置
export const SECURITY_CONFIG = {
  BCRYPT_SALT_ROUNDS: 12,
  SESSION_MAX_AGE: 7 * 24 * 60 * 60 * 1000, // 7天
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_DURATION: 15 * 60 * 1000 // 15分钟
}; 