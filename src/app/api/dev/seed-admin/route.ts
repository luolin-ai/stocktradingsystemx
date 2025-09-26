import type { NextRequest } from 'next/server';

async function signUpAdmin(origin: string, email: string, password: string, name: string) {
  const url = new URL('/api/auth/sign-up/email', origin);
  const res = await fetch(url.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name }),
    // 保证同机请求携带必要的 cookies/headers（一般不需要）
    cache: 'no-store',
  });
  return res;
}

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

export async function GET(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get('secret') || '';
  if (!process.env.SEED_SECRET || secret !== process.env.SEED_SECRET) {
    return json({ success: false, error: 'Forbidden' }, 403);
  }
  const email = process.env.INIT_ADMIN_EMAIL || 'admin@example.com';
  const password = process.env.INIT_ADMIN_PASSWORD || 'Admin123!';
  const name = `${process.env.INIT_ADMIN_FIRST_NAME || 'System'} ${process.env.INIT_ADMIN_LAST_NAME || 'Admin'}`;
  try {
    const res = await signUpAdmin(req.nextUrl.origin, email, password, name);
    if (res.ok) return json({ success: true, created: true });
    // 如果已存在（可能 409 或 400），视为同步完成
    if (res.status >= 400) {
      const body = await res.text();
      return json({ success: true, created: false, status: res.status, body }, 200);
    }
    return json({ success: false, status: res.status }, 500);
  } catch (e: any) {
    return json({ success: false, error: e?.message || 'seed failed' }, 500);
  }
}

export async function POST(req: NextRequest) {
  const secret = req.headers.get('x-seed-secret') || '';
  if (!process.env.SEED_SECRET || secret !== process.env.SEED_SECRET) {
    return json({ success: false, error: 'Forbidden' }, 403);
  }
  const email = process.env.INIT_ADMIN_EMAIL || 'admin@example.com';
  const password = process.env.INIT_ADMIN_PASSWORD || 'Admin123!';
  const name = `${process.env.INIT_ADMIN_FIRST_NAME || 'System'} ${process.env.INIT_ADMIN_LAST_NAME || 'Admin'}`;
  try {
    const res = await signUpAdmin(req.nextUrl.origin, email, password, name);
    if (res.ok) return json({ success: true, created: true });
    const body = await res.text();
    return json({ success: true, created: false, status: res.status, body }, 200);
  } catch (e: any) {
    return json({ success: false, error: e?.message || 'seed failed' }, 500);
  }
} 