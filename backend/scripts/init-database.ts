import mongoose from 'mongoose';
import { UserModel } from '../models/UserModel';
import { connectDB, disconnectDB } from '../common/database';

interface InitOptions {
  createIndexes?: boolean;
  createCollections?: boolean;
  seedData?: boolean;
}

/**
 * Database initializer used during application startup.
 * Ensures required collections, indexes and a default admin user exist.
 */
export default class DatabaseInitializer {
  private options: Required<InitOptions>;

  constructor(options: InitOptions = {}) {
    this.options = {
      createIndexes: true,
      createCollections: true,
      seedData: true,
      ...options,
    };
  }

  /** Initialize database structure */
  async initialize(): Promise<void> {
    // Ensure connection (in case this is executed standalone)
    if (!mongoose.connection.readyState) {
      await connectDB();
    }

    const db = mongoose.connection.db;

    if (this.options.createCollections) {
      const collections = await db.listCollections().toArray();
      const collectionNames = collections.map(c => c.name);
      if (!collectionNames.includes(UserModel.collection.name)) {
        await db.createCollection(UserModel.collection.name);
      }
    }

    if (this.options.createIndexes) {
      await UserModel.createIndexes();
    }

    if (this.options.seedData) {
      await this.createDefaultAdmin();
    }
  }

  /** Validate database state */
  async validate(): Promise<boolean> {
    // simple validation: ensure admin user exists
    const adminExists = await UserModel.findOne({ role: 'admin' });
    return !!adminExists;
  }

  /** Create a default admin account if one doesn't exist */
  private async createDefaultAdmin(): Promise<void> {
    const email = process.env.INIT_ADMIN_EMAIL || 'admin@example.com';
    const password = process.env.INIT_ADMIN_PASSWORD || 'Admin123!';
    const firstName = process.env.INIT_ADMIN_FIRST_NAME || 'System';
    const lastName = process.env.INIT_ADMIN_LAST_NAME || 'Admin';

    const existing = await UserModel.findOne({ email });
    if (existing) {
    
      console.log('✅ 默认管理员用户已存在');
      return;
    }

    // 生成唯一的邀请码
    const inviteCode = await this.generateUniqueInviteCode();

    const adminUser = new UserModel({
      email,
      password,
      firstName,
      lastName,
      role: 'admin',
      isEmailVerified: true,
      membershipType: 'admin',
      membershipStatus: 'active',
      inviteCode,
    } as any);

    await adminUser.save();
    console.log('✅ 默认管理员用户创建成功');
  }

  // 生成系统内唯一的邀请码
  private async generateUniqueInviteCode(): Promise<string> {
    // 简单的人类可读码：大写字母+数字，长度8
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const createCode = () =>
      Array.from({ length: 8 })
        .map(() => alphabet[Math.floor(Math.random() * alphabet.length)])
        .join('');

    // 最多尝试20次避免极端碰撞
    for (let i = 0; i < 20; i += 1) {
      const code = createCode();
      const exists = await UserModel.findOne({ inviteCode: code }).lean();
      if (!exists) return code;
    }
    // 退化策略：时间戳后缀
    return `ADM-${Date.now().toString(36).toUpperCase()}`;
  }
}

// Allow running this file directly for manual initialization
if (require.main === module) {
  (async () => {
    const initializer = new DatabaseInitializer();
    await initializer.initialize();
    await disconnectDB();
  })().catch(async err => {
    console.error('❌ 数据库初始化失败:', err);
    await disconnectDB();
    process.exit(1);
  });
}
