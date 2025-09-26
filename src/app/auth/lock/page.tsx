'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LockPage() {
  const router = useRouter();

  useEffect(() => {
    // 重定向到默认的锁定界面
    router.replace('/auth/lock/default');
  }, [router]);

  return null; // 不渲染任何内容，因为会立即重定向
} 