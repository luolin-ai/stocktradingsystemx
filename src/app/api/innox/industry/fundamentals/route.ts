import { NextRequest, NextResponse } from 'next/server';

function normalizeMarket(v?: string | null): 'hk' | 'us' {
	const s = String(v || '').toLowerCase();
	if (s === 'hk' || s === 'hongkong') return 'hk';
	if (s === 'us' || s === 'usa' || s === 'nyse' || s === 'nasdaq') return 'us';
	return 'hk';
}

function padLeft(num: string, len: number): string {
	let s = num.replace(/^0+/, '');
	if (s.length === 0) s = '0';
	return s.padStart(len, '0');
}

function toFundamentalsSymbol(sym: string, market: 'hk' | 'us'): string {
	const s = String(sym || '').trim().toUpperCase();
	if (market === 'hk') {
		if (s.endsWith('.HK')) return s;
		if (s.includes(':HK')) {
			const n = s.replace(':HK', '');
			const digits = n.replace(/^HK\.?/, '').match(/\d+/)?.[0] || n;
			return `${padLeft(digits, 4)}.HK`;
		}
		const m = s.match(/^(?:HK[\.:])?(\d{1,5})(?:\.HK)?$/);
		if (m) return `${padLeft(m[1], 4)}.HK`;
		return s.replace(':HK', '.HK');
	}
	// US 直接返回
	return s.replace(':US', '').replace('.US', '');
}

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = req.nextUrl;
		const market = normalizeMarket(searchParams.get('market'));
		const currency = (searchParams.get('currency') || (market === 'hk' ? 'HKD' : 'USD')).toUpperCase();
		const modules = searchParams.get('modules') || 'price,assetProfile,getCeo,quoteDetail,morningstarFinancials,quoteTrailingReturns';
		const modulesFields = searchParams.get('modulesFields') || 'totalRevenue,psRatio,inventories,ytdChangePercent';
		const quoteTypesFilter = searchParams.get('quoteTypesFilter') || 'equity';

		// 支持 symbols 或 symbol（单个）
		let symbolsRaw = searchParams.get('symbols') || searchParams.get('symbol') || '';
		symbolsRaw = symbolsRaw.trim();
		if (!symbolsRaw) {
			return NextResponse.json({ success: false, error: '缺少 symbols' }, { status: 400 });
		}
		const symbols = symbolsRaw.split(',').map((s) => s.trim()).filter(Boolean);
		const normalized = symbols.map((s) => toFundamentalsSymbol(s, market));

		const url = new URL('http://47.237.162.225:8000/fundamentals/v11');
		url.searchParams.set('symbols', normalized.join(','));
		url.searchParams.set('modules', modules);
		url.searchParams.set('modulesFields', modulesFields);
		url.searchParams.set('quoteTypesFilter', quoteTypesFilter);
		url.searchParams.set('currency', currency);
		url.searchParams.set('market', market);

		const controller = new AbortController();
		const t = setTimeout(() => controller.abort(), 30000);
		try {
			const r = await fetch(url.toString(), { signal: controller.signal, headers: { accept: 'application/json' } });
			const j = await r.json().catch(() => null);
			return NextResponse.json(j ?? { success: false }, { status: r.ok ? 200 : r.status || 500 });
		} finally {
			clearTimeout(t);
		}
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 