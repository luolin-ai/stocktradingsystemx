'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

export default function DividendsPage() {
	const router = useRouter();
	const sp = useSearchParams();
	useEffect(() => {
		const symbol = sp.get('symbol') || '0700:HK';
		router.replace(`/innox/charting/overview?symbol=${encodeURIComponent(symbol)}`);
	}, [router, sp]);
	return null;
} 