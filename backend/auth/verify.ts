import { NextRequest } from 'next/server';
import { getAuth } from '../../src/lib/auth';
import { UserModel } from '../models/UserModel';

export const TokenName = 'INNOXai_token';
export const ERROR_ENUM = { unAuthorization: 'unAuthorization', forbidden: 'forbidden' } as const;

async function getSessionFromRequest(req: NextRequest) {
  const auth = await getAuth();
  // 通过 Better Auth 读取会话（直接传入 NextRequest 的 headers）
  const session = await auth.api.getSession({ headers: req.headers as any });
  return session || null;
}

export async function requireUserId(req: NextRequest): Promise<string> {
  const session = await getSessionFromRequest(req);
  if (!session?.user?.id) throw new Error('Unauthorized');
  return String(session.user.id);
}

export async function requireUser(req: NextRequest) {
  const userId = await requireUserId(req);
  const user = await UserModel.findById(userId);
  if (!user) throw new Error('Unauthorized');
  return user;
}

export async function requireRole(req: NextRequest, roles: Array<'admin' | 'user'>) {
  const session = await getSessionFromRequest(req);
  if (!session?.user?.id) throw new Error('Unauthorized');

  // 先从会话读取角色
  let role = (session.user as any).role as 'admin' | 'user' | undefined;

  // 若会话未携带角色或不是要求的角色，回退到数据库读真实角色
  if (!role || (roles.length && !roles.includes(role))) {
    const userId = String(session.user.id);
    let dbUser = await UserModel.findById(userId).lean();
    if (!dbUser && session.user.email) {
      dbUser = await (UserModel as any).findOne({ email: session.user.email }).lean();
    }
    if (dbUser) {
      role = (dbUser as any).role || 'user';
    }
  }

  if (!role) role = 'user';
  if (roles.length && !roles.includes(role)) throw new Error('Forbidden');
  return { userId: String(session.user.id), role };
}

// 兼容旧方法签名（少量调用场景直接读取 userId / role）
export async function authCookieToken(_: string | undefined, __?: string | undefined) {
  return Promise.reject('Deprecated');
}

export async function authUserSessionFromReq(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session?.user?.id) throw new Error('Unauthorized');
  return { userId: String(session.user.id), email: session.user.email, role: (session.user as any).role };
}

// 兼容导出（部分文件可能引用）
export const setCookie = () => {};
export const clearCookie = () => {};
export const parseTokenFromRequest = () => null;
export const parseTokenFromCookieHeader = () => null;
export const verifyToken = () => null;
export const authCert = async (props: any) => ({ isOwner: true, canWrite: true, ...props });
export const authRequestFromLocal = async () => true; 