import { NextRequest, NextResponse } from 'next/server';

const BASE = process.env.HK_API_BASE || 'http://47.237.162.225:8000';

function normSymbol(input: string): string {
	const s = (input || '').trim();
	if (!s) return s;
	// 0700.HK -> 700, 700.HK -> 700, 0700 -> 700
	if (/\.HK$/i.test(s)) {
		const num = s.replace(/\.HK$/i, '');
		return String(Number(num));
	}
	if (/^0*\d+$/.test(s)) return String(Number(s));
	return s;
}

async function fetchWithRetry(url: string, options: RequestInit, retries = 3): Promise<Response> {
	for (let i = 0; i < retries; i++) {
		try {
			const res = await fetch(url, options);
			return res;
		} catch (e) {
			if (i === retries - 1) throw e;
			// 指数退避
			await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i)));
		}
	}
	throw new Error(`Failed after ${retries} retries`);
}

export async function GET(req: NextRequest) {
	try {
		const sp = req.nextUrl.searchParams;
		const rawSymbol = sp.get('symbol') || '';
		const symbol = normSymbol(rawSymbol);
		const interval = sp.get('interval') || '1d';
		const market = sp.get('market') || 'hk';
		let start = sp.get('start') || '';
		let end = sp.get('end') || '';
		const range = sp.get('range') || '';

		// 确保至少有 start 或 range 参数
		// 总是使用 start/end 参数，根据 range 计算 start
		if (!start) {
			// 根据 range 参数计算 start 日期
			const now = new Date();
			let startDate = new Date(now);
			
			if (range === '1d') startDate.setDate(now.getDate() - 1);
			else if (range === '5d') startDate.setDate(now.getDate() - 5);
			else if (range === '1mo') startDate.setMonth(now.getMonth() - 1);
			else if (range === '3mo') startDate.setMonth(now.getMonth() - 3);
			else if (range === '6mo') startDate.setMonth(now.getMonth() - 6);
			else if (range === '1y') startDate.setFullYear(now.getFullYear() - 1);
			else if (range === 'ytd') startDate = new Date(now.getFullYear(), 0, 1); // 1月1日
			else if (range === 'max') startDate = new Date(now.getFullYear() - 10, now.getMonth(), now.getDate()); // 10年前
			else startDate.setFullYear(now.getFullYear() - 1); // 默认1年
			
			start = startDate.toISOString().slice(0, 10);
		}
		
		// 确保有 end 参数
		if (!end) {
			end = new Date().toISOString().slice(0, 10);
		}

		const qs = new URLSearchParams();
		if (symbol) qs.set('symbol', symbol);
		qs.set('interval', interval);
		qs.set('market', market);
		
		// 根据提供的参数选择查询方式
		// 始终使用 start/end 参数，不再传递 range
		qs.set('start', start);
		qs.set('end', end);

		const url = `${BASE.replace(/\/$/, '')}/prices?${qs.toString()}`;
		console.log(`[hk/prices] Fetching: ${url}`);
		const controller = new AbortController();
		const t = setTimeout(() => controller.abort(), 30000);
		try {
			const res = await fetchWithRetry(url, { 
				signal: controller.signal, 
				headers: { 
					'accept': 'application/json',
					'user-agent': 'Mozilla/5.0 INNOX/1.0'
				} 
			}, 3);
			if (!res.ok) {
				const errText = await res.text().catch(() => '');
				console.error(`[hk/prices] Upstream error: ${res.status} ${errText.slice(0, 100)}`);
				return NextResponse.json({ success: false, error: `Upstream ${res.status}`, details: errText.slice(0, 500) }, { status: 502 });
			}
			const data = await res.json();
			console.log(`[hk/prices] Success: ${symbol}, points=${data?.data?.length || 0}`);
			return NextResponse.json({ success: true, data, source: url });
		} finally {
			clearTimeout(t);
		}
	} catch (e: any) {
		console.error(`[hk/prices] Error:`, e?.message || e);
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 