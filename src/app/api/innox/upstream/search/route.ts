import { NextRequest, NextResponse } from 'next/server';

function inferMarket(q: string): 'HK' | 'US' {
	const s = (q || '').toUpperCase();
	if (/\.HK$/.test(s) || /:HK$/.test(s) || /^\d{1,6}(?:\.HK)?$/.test(s)) return 'HK';
	return 'US';
}

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = new URL(req.url);
		let q = (searchParams.get('q') || '').trim();
		let market = (searchParams.get('market') || '').toUpperCase() as 'HK' | 'US' | '';
		const asset = (searchParams.get('asset') || 'equity').toLowerCase(); // equity|all
		if (!q) return NextResponse.json({ success: true, data: [] });
		// Normalize HK query to 0700.HK form
		let s = q.toUpperCase();
		if (!market) market = inferMarket(s);
		if (market === 'HK') {
			if (/^\d{1,6}$/.test(s)) {
				const code = String(parseInt(s, 10)).padStart(4, '0');
				s = `${code}.HK`;
			} else if (/:HK$/.test(s)) {
				s = s.replace(/:HK$/, '.HK');
			}
		}
		const lang = market === 'HK' ? 'zh-Hant-HK' : 'en-US';
		const region = market === 'HK' ? 'HK' : 'US';
		const upstream = `http://47.237.162.225:8000/search/v1?q=${encodeURIComponent(s)}&lang=${encodeURIComponent(lang)}&region=${encodeURIComponent(region)}&quotesCount=7&enableNews=false`;
		const res = await fetch(upstream, { next: { revalidate: 5 } });
		if (!res.ok) return NextResponse.json({ success: false, error: `Upstream ${res.status}` }, { status: 502 });
		const raw = await res.json();
		let quotes: any[] = Array.isArray(raw?.quotes) ? raw.quotes : [];
		quotes = quotes.sort((a, b) => (Number(b?.score) || 0) - (Number(a?.score) || 0));
		if (asset === 'equity') quotes = quotes.filter((it) => String(it?.quoteType || '').toUpperCase() === 'EQUITY');
		const items = quotes.map((it) => ({
			symbol: String(it?.symbol || ''),
			name: String(it?.shortname || it?.longname || it?.name || ''),
			exchange: String(it?.exchDisp || it?.exchange || ''),
			type: String(it?.quoteType || ''),
			typeDisp: String(it?.typeDisp || ''),
			sector: String(it?.sectorDisp || it?.sector || ''),
			industry: String(it?.industryDisp || it?.industry || ''),
		})).filter((x) => x.symbol);
		return NextResponse.json({ success: true, data: items, raw });
	} catch (e: any) {
		return NextResponse.json({ success: false, error: e?.message || 'Unknown error' }, { status: 500 });
	}
} 