"use client";

import Link from 'next/link';
import React from 'react';

export default function UnauthorizedPage() {
  return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b1220' }}>
      <div style={{ width: '100%', maxWidth: 520, padding: '28px 24px', background: 'rgba(17, 24, 39, 0.6)', border: '1px solid rgba(148,163,184,0.25)', borderRadius: 16, boxShadow: '0 10px 30px rgba(0,0,0,0.25)', color: '#e5e7eb' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: 10, background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.35)', color: '#fca5a5', fontWeight: 700 }}>401</span>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#f3f4f6' }}>未授权访问</h1>
        </div>
        <p style={{ margin: '8px 0 16px 0', color: '#94a3b8', lineHeight: 1.7 }}>
          您需要先登录才能使用该功能。请使用已注册账号登录，或前往注册页面创建新账号。
        </p>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/innox/sign-in" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '10px 14px', borderRadius: 10, background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.35)', color: '#34d399', fontWeight: 700, textDecoration: 'none' }}>前往登录</Link>
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '10px 14px', borderRadius: 10, background: 'rgba(148,163,184,0.18)', border: '1px solid rgba(148,163,184,0.35)', color: '#cbd5e1', fontWeight: 600, textDecoration: 'none' }}>返回首页</Link>
        </div>
      </div>
    </main>
  );
} 