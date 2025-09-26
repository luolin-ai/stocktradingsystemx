'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SignInPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/innox/sign-in');
  }, [router]);

  return null;
} 