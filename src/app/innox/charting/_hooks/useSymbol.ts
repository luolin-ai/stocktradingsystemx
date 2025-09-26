'use client';

import { useSearchParams, usePathname } from 'next/navigation';

export function useSymbolFromQuery(defaultSymbol: string = '0700:HK'): string {
	const sp = useSearchParams();
	const pathname = usePathname();
	if (!sp) {
		if (typeof window === 'undefined') return defaultSymbol;
		const url = new URL(window.location.href);
		return url.searchParams.get('symbol') || defaultSymbol;
	}
	let sym = sp.get('symbol');
	if (!sym && pathname) {
		const m = pathname.match(/\/company\/(.+?)\//);
		if (m && m[1]) sym = decodeURIComponent(m[1]);
	}
	return sym || defaultSymbol;
}

export function toHKApiSymbol(sym: string): string {
	const s = String(sym || '').toUpperCase().trim();
	const m1 = s.match(/^(\d{1,5}):HK$/);
	if (m1) return `${String(parseInt(m1[1], 10))}.HK`;
	const m2 = s.match(/^HK[\.|:](\d{1,5})$/);
	if (m2) return `${String(parseInt(m2[1], 10))}.HK`;
	const m3 = s.match(/^(0*\d{1,5})(?:\.HK)?$/);
	if (m3) return `${String(parseInt(m3[1], 10))}.HK`;
	return s.replace(':HK', '.HK');
} 