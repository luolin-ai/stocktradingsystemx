import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import mongoose from 'mongoose';
import { connectDB, getMongooseConnection } from '../../backend/common/database';
import crypto from 'crypto';

let cachedAuth: ReturnType<typeof betterAuth> | null = null;

function getNativeDb() {
  const conn = getMongooseConnection();
  const db = (conn as any).connection?.db || (mongoose as any).connection?.db;
  if (!db) {
    throw new Error('MongoDB 未连接，无法初始化 Better Auth 数据库适配器');
  }
  return db;
}

async function waitNativeDbReady(timeoutMs = 10000): Promise<any> {
  const started = Date.now();
  // 先尝试连接
  try { await connectDB(); } catch {}
  while (Date.now() - started < timeoutMs) {
    try {
      const db = getNativeDb();
      if (db) return db;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  // 最后一试
  const db = getNativeDb();
  return db;
}

function resolveAuthSecret(): string {
  const envSecret = process.env.BETTER_AUTH_SECRET;
  if (envSecret && envSecret.trim().length >= 16) return envSecret.trim();
  if (process.env.NODE_ENV !== 'production') {
    const ephemeral = crypto.randomBytes(32).toString('hex');
    console.warn('[Better Auth] 未设置 BETTER_AUTH_SECRET，开发环境使用一次性随机密钥（重启将失效）');
    return ephemeral;
  }
  throw new Error('缺少 BETTER_AUTH_SECRET（生产环境必须提供）');
}

export async function getAuth() {
  if (cachedAuth) return cachedAuth;
  const db = await waitNativeDbReady(12000);
  const instance = betterAuth({
    secret: resolveAuthSecret(),
    emailAndPassword: {
      enabled: true,
      // requireEmailVerification: true,
    },
    database: mongodbAdapter(db),
    baseURL: process.env.BETTER_AUTH_URL,
    trustedOrigins: [
      process.env.NEXT_PUBLIC_APP_URL || '',
      process.env.NEXT_PUBLIC_BETTER_AUTH_URL || '',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://192.168.98.1:3000',
      'http://47.237.162.225:3000',
      'https://innoxai.com',
      'https://www.innoxai.com',
    ].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i),
  });
  cachedAuth = instance;
  return instance;
} 