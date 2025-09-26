import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

// 用戶模型接口
export interface IUser extends Document {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'user' | 'admin';
  isEmailVerified: boolean;
  emailVerificationCode?: string;
  emailVerificationExpires?: Date;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  membershipType: 'subscription' | 'enterprise' | 'admin';
  membershipStatus: 'active' | 'expired' | 'pending';
  membershipExpiry?: Date;
  companyId?: string;
  companyName?: string;
  isCompanyAdmin?: boolean;
  invitedBy?: string;
  inviteCode?: string;
  paymentHistory?: Array<{
    amount: number;
    currency: string;
    paymentMethod: string;
    paymentDate: Date;
    status: 'completed' | 'pending' | 'failed';
    transactionId: string;
    membershipType: string;
    membershipPeriod: number; // 天數
  }>;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
  generateEmailVerificationCode(): string;
  generatePasswordResetToken(): string;
  // 新增：登录验证码字段
  loginVerificationCode?: string;
  loginVerificationExpires?: Date;
  // 联系方式
  phone?: string;
  notificationSettings?: {
    email: boolean;
    push: boolean;
    sms: boolean;
  };
  // 用户偏好设置
  preferences?: {
    language: string;
    timezone: string;
    theme: string;
  };
}

// 公司模型接口
export interface ICompany extends Document {
  name: string;
  adminUserId: string;
  licenseCount: number;
  usedLicenses: number;
  membershipType: 'subscription' | 'enterprise';
  membershipStatus: 'active' | 'expired' | 'pending';
  membershipExpiry?: Date;
  paymentHistory?: Array<{
    amount: number;
    currency: string;
    paymentMethod: string;
    paymentDate: Date;
    status: 'completed' | 'pending' | 'failed';
    transactionId: string;
    membershipType: string;
    membershipPeriod: number; // 天數
    licenseCount: number;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

// 用戶模型 Schema
const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationCode: String,
    emailVerificationExpires: Date,
    // 新增：登录验证码字段
    loginVerificationCode: String,
    loginVerificationExpires: Date,
    resetPasswordToken: String,
    resetPasswordExpires: Date,
    membershipType: { type: String, enum: ['subscription', 'enterprise', 'admin'], default: 'subscription' },
    membershipStatus: { type: String, enum: ['active', 'expired', 'pending'], default: 'pending' },
    membershipExpiry: Date,
    companyId: { type: String, ref: 'Company' },
    companyName: { type: String },
    isCompanyAdmin: { type: Boolean, default: false },
    invitedBy: { type: String, ref: 'User' },
    inviteCode: { type: String },
    paymentHistory: [{
      amount: Number,
      currency: { type: String, default: 'CNY' },
      paymentMethod: String,
      paymentDate: { type: Date, default: Date.now },
      status: { type: String, enum: ['completed', 'pending', 'failed'], default: 'completed' },
      transactionId: String,
      membershipType: String,
      membershipPeriod: Number, // 天數
    }],
    lastLoginAt: Date,
    // 联系方式
    phone: { type: String, default: '' },
    // 通知设置
    notificationSettings: {
      email: { type: Boolean, default: false },
      push: { type: Boolean, default: false },
      sms: { type: Boolean, default: false },
    },
    // 用户偏好设置
    preferences: {
      language: { type: String, default: 'zh-HK' },
      timezone: { type: String, default: '' },
      theme: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

// 公司模型 Schema
const companySchema = new Schema<ICompany>(
  {
    name: { type: String, required: true },
    adminUserId: { type: String, ref: 'User', required: true },
    licenseCount: { type: Number, default: 1 },
    usedLicenses: { type: Number, default: 1 },
    membershipType: { type: String, enum: ['subscription', 'enterprise'], default: 'subscription' },
    membershipStatus: { type: String, enum: ['active', 'expired', 'pending'], default: 'pending' },
    membershipExpiry: Date,
    paymentHistory: [{
      amount: Number,
      currency: { type: String, default: 'CNY' },
      paymentMethod: String,
      paymentDate: { type: Date, default: Date.now },
      status: { type: String, enum: ['completed', 'pending', 'failed'], default: 'completed' },
      transactionId: String,
      membershipType: String,
      membershipPeriod: Number, // 天數
      licenseCount: Number,
    }],
  },
  { timestamps: true }
);

// 在保存之前哈希密码
userSchema.pre('save', async function (next) {
  try {
    // 允许通过内部标记跳过哈希（用于明文迁移时避免重复哈希）
    if ((this as any)._skipPasswordHashing === true) {
      delete (this as any)._skipPasswordHashing;
      return next();
    }

    if (!this.isModified('password')) {
      return next();
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err as any);
  }
});

// 在 findOneAndUpdate 时哈希密码（若有更新）
userSchema.pre('findOneAndUpdate', async function (next) {
  try {
    // @ts-ignore: accessing mongoose internal update object
    const update: any = this.getUpdate();
    if (!update) return next();

    // 支持通过内部标记跳过哈希
    if (update._skipPasswordHashing === true || (update.$set && update.$set._skipPasswordHashing === true)) {
      if (update._skipPasswordHashing) delete update._skipPasswordHashing;
      if (update.$set && update.$set._skipPasswordHashing) delete update.$set._skipPasswordHashing;
      return next();
    }

    const password = update.password || (update.$set && update.$set.password);
    if (!password) return next();

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(password, salt);

    if (update.password) {
      update.password = hashed;
    }
    if (update.$set && update.$set.password) {
      update.$set.password = hashed;
    }

    next();
  } catch (err) {
    next(err as any);
  }
});

// 密碼比較方法（兼容历史明文密码，并在首次成功后自动迁移为哈希）
userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  const stored = this.password || '';
  const isBcryptHash = /^\$2[aby]\$/.test(stored);

  if (!isBcryptHash) {
    const matches = candidatePassword === stored;
    if (!matches) return false;

    // 明文匹配成功，迁移为哈希并保存（避免重复哈希）
    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(stored, salt);
    (this as any)._skipPasswordHashing = true;
    this.password = hashed;
    try {
      await this.save();
    } catch (_) {
      // 迁移失败不阻止当前登录
    }
    return true;
  }

  return bcrypt.compare(candidatePassword, stored);
};

// 生成郵箱驗證碼
userSchema.methods.generateEmailVerificationCode = function (): string {
  // 生成6位數字驗證碼
  const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
  this.emailVerificationCode = verificationCode;
  this.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24小時有效期
  return verificationCode;
};

// 生成密碼重置令牌
userSchema.methods.generatePasswordResetToken = function (): string {
  const resetToken = crypto.randomBytes(32).toString('hex');
  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');
  this.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1小時有效期
  return resetToken;
};

// 靜態方法：根據驗證碼查找用戶
userSchema.statics.findByVerificationCode = function(code: string) {
  return this.findOne({
    emailVerificationCode: code,
    emailVerificationExpires: { $gt: Date.now() }
  });
};

// 靜態方法：根據重置令牌查找用戶
userSchema.statics.findByResetToken = function(token: string) {
  return this.findOne({
    resetPasswordToken: crypto.createHash('sha256').update(token).digest('hex'),
    resetPasswordExpires: { $gt: Date.now() }
  });
};

// 定義模型
export const User = mongoose.models.User || mongoose.model<IUser>('User', userSchema);
export const Company = mongoose.models.Company || mongoose.model<ICompany>('Company', companySchema);

export default User; 