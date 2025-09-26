import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
	try {
		const { searchParams, origin } = req.nextUrl;
		const symbol = (searchParams.get('symbol') || '').trim();
		if (!symbol) return NextResponse.json({ success: false, error: '缺少 symbol' }, { status: 400 });

		const ovUrl = `${origin}/api/innox/hk/overview?symbol=${encodeURIComponent(symbol)}`;
		const prUrl = `${origin}/api/innox/hk/prices?symbol=${encodeURIComponent(symbol)}&range=1d`;

		const [ovRes, prRes] = await Promise.all([
			fetch(ovUrl, { headers: { accept: 'application/json' } }),
			fetch(prUrl, { headers: { accept: 'application/json' } }),
		]);
		const ov = await ovRes.json().catch(() => ({}));
		const pr = await prRes.json().catch(() => ({}));

		// 尝试从 overview 提取名称
		const name = ov?.data?.name || ov?.data?.companyName || ov?.data?.basic?.name || null;
		// 尝试从 prices 提取最近价格与涨跌
		let price: number | null = null;
		let priceChange: number | null = null;
		let priceChangePercent: number | null = null;
		const series = pr?.data?.data || pr?.data?.series || [];
		if (Array.isArray(series) && series.length) {
			const last = series[series.length - 1];
			const prev = series[series.length - 2] || null;
			const lastClose = Number(last?.close ?? last?.c ?? last?.price);
			const prevClose = prev ? Number(prev?.close ?? prev?.c ?? prev?.price) : null;
			if (Number.isFinite(lastClose)) {
				price = lastClose;
				if (Number.isFinite(prevClose as number)) {
					priceChange = lastClose - (prevClose as number);
					priceChangePercent = (priceChange / (prevClose as number)) * 100;
				}
			}
		}

		return NextResponse.json({ success: true, data: { symbol, name, price, priceChange, priceChangePercent } });
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 