'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function VerificationPage() {
  const router = useRouter();

  useEffect(() => {
    // 重定向到默认的验证界面
    router.replace('/auth/verification/default');
  }, [router]);

  return null; // 不渲染任何内容，因为会立即重定向
} 