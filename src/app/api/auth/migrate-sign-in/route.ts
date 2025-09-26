import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseAndHealthCheck } from '../../../../../backend/middleware/database';
import { UserModel } from '../../../../../backend/models/UserModel';

async function handler(req: NextRequest) {
  try {
    if (req.method !== 'POST') {
      return NextResponse.json({ success: false, error: 'Method not allowed' }, { status: 405 });
    }
    const { email, password } = await req.json();
    if (typeof email !== 'string' || typeof password !== 'string') {
      return NextResponse.json({ success: false, error: 'Invalid params' }, { status: 400 });
    }

    const user = await (UserModel as any).findOne({ email });
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    const ok = await (user as any).comparePassword(password);
    if (!ok) {
      return NextResponse.json({ success: false, error: 'Invalid credentials' }, { status: 401 });
    }

    const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || 'User Default';

    // 尝试在 Better Auth 中创建对应账号
    const url = new URL('/api/auth/sign-up/email', req.nextUrl.origin);
    const res = await fetch(url.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name })
    });

    if (!res.ok && res.status !== 400 && res.status !== 409) {
      const txt = await res.text().catch(() => '');
      return NextResponse.json({ success: false, error: `better-auth sign-up failed: ${res.status} ${txt}` }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('migrate-sign-in failed:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

export const POST = withDatabaseAndHealthCheck(handler); 