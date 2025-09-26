import { NextRequest, NextResponse } from 'next/server';

const DEFAULT_TIMEOUT_MS = 15000;

export async function POST(request: NextRequest) {
	const url = new URL(request.url);
	const market = url.searchParams.get('market') || 'hk';

	let payload: any;
	try {
		payload = await request.json();
	} catch (e) {
		return NextResponse.json(
			{ error: '無效的JSON請求體' },
			{ status: 400 }
		);
	}

	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
	const upstreamUrl = `http://47.237.162.225:8000/screener?market=${encodeURIComponent(market)}`;

	try {
		const res = await fetch(upstreamUrl, {
			method: 'POST',
			headers: {
				accept: 'application/json',
				'content-type': 'application/json',
			},
			body: JSON.stringify(payload ?? {}),
			signal: controller.signal,
		});

		clearTimeout(timeout);

		const text = await res.text();
		if (!res.ok) {
			return NextResponse.json(
				{ error: '上游服務返回錯誤', status: res.status, message: text?.slice(0, 500) },
				{ status: 502 }
			);
		}

		// 透傳上游JSON
		try {
			const json = text ? JSON.parse(text) : {};
			return NextResponse.json(json);
		} catch {
			// 上游返回非JSON，包一層返回
			return NextResponse.json({ raw: text });
		}
	} catch (err: any) {
		clearTimeout(timeout);
		const isAbort = err?.name === 'AbortError';
		return NextResponse.json(
			{ error: isAbort ? '請求超時' : '上游服務不可用', message: String(err?.message || err) },
			{ status: 504 }
		);
	}
} 