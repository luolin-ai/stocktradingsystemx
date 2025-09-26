import { NextRequest, NextResponse } from 'next/server';

function isAllowed(urlStr: string): boolean {
	try {
		const u = new URL(urlStr);
		if (!/^https?:$/.test(u.protocol)) return false;
		const allowHosts: string[] = [];
		const minioHost = process.env.MINIO_ENDPOINT ? `${process.env.MINIO_ENDPOINT}:${process.env.MINIO_PORT || '9000'}` : '';
		if (minioHost) allowHosts.push(minioHost.toLowerCase());
		const publicBase = process.env.MINIO_PUBLIC_BASE_URL || '';
		try { if (publicBase) allowHosts.push(new URL(publicBase).host.toLowerCase()); } catch {}
		// 默认也允许与本服务同域（但通常无需代理）
		allowHosts.push('localhost:9000');
		allowHosts.push('127.0.0.1:9000');
		return allowHosts.includes(u.host.toLowerCase());
	} catch { return false; }
}

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = new URL(req.url);
		const url = String(searchParams.get('url') || '').trim();
		if (!url) return NextResponse.json({ success: false, error: 'missing url' }, { status: 400 });
		if (!isAllowed(url)) return NextResponse.json({ success: false, error: 'url not allowed' }, { status: 400 });
		const r = await fetch(url, { cache: 'no-store' } as any);
		let html = await r.text();
		// 去除意外的代码围栏 ```html / ``` 前缀
		try {
			const trimmed = html.trimStart();
			if (trimmed.startsWith('```html')) {
				const idx = trimmed.indexOf('```', 6);
				if (idx > 0) html = trimmed.slice(6, idx) + trimmed.slice(idx + 3);
				else html = trimmed.replace(/^```html\s*/i, '');
			} else if (trimmed.startsWith('```')) {
				const idx = trimmed.indexOf('```', 3);
				if (idx > 0) html = trimmed.slice(3, idx) + trimmed.slice(idx + 3);
				else html = trimmed.replace(/^```\s*/i, '');
			}
		} catch {}
		return new NextResponse(html, {
			status: r.status,
			headers: {
				'Content-Type': 'text/html; charset=utf-8',
				'Cache-Control': 'no-store',
			},
		});
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 