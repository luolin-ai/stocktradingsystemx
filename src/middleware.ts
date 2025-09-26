import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PAGE_PATHS = ['/innox/sign-in', '/innox/sign-up', '/innox/forgot-password'];
const PUBLIC_API_PREFIXES = ['/api/auth', '/api/i18n', '/api/better-auth', '/api/innox/yf', '/api/innox/hk', '/api/innox/charting', '/api/innox/upstream'];

function isAuthedByCookie(req: NextRequest): boolean {
  try {
    const names = req.cookies.getAll().map((c) => c.name);
    // 兼容 better-auth 常见 cookie 命名
    return names.some((n) =>
      n.includes('better-auth') || n === 'session_token' || n === 'auth.session' || n === '__Secure-auth.session'
    );
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // 白名单 API（无需鉴权）
  if (PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const authed = isAuthedByCookie(req);

  // 保护 /api/admin/*、/api/innox/*、/api/trading/*：仅检查是否登录（细粒度权限在各自 API 内部校验）
  if (pathname.startsWith('/api/admin') || pathname.startsWith('/api/innox') || pathname.startsWith('/api/trading')) {
    if (!authed) return NextResponse.json({ success: false, error: '未授权' }, { status: 401 });
    return NextResponse.next();
  }

  // 保护 /admin/* 页面与 /innox/*（公共页除外）：仅检查是否登录（权限在页面/请求内处理）
  if (pathname.startsWith('/admin')) {
    if (!authed) {
      const url = req.nextUrl.clone();
      url.pathname = '/innox/sign-in';
      url.search = search ? `?redirect=${encodeURIComponent(pathname + search)}` : `?redirect=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith('/innox')) {
    const isPublic = PUBLIC_PAGE_PATHS.some((p) => pathname.startsWith(p));
    if (!isPublic && !authed) {
      const url = req.nextUrl.clone();
      url.pathname = '/innox/sign-in';
      url.search = search ? `?redirect=${encodeURIComponent(pathname + search)}` : `?redirect=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/innox/:path*', '/admin/:path*', '/api/innox/:path*', '/api/admin/:path*', '/api/auth/:path*', '/api/i18n/:path*', '/api/better-auth/:path*', '/api/trading/:path*']
};
