import { NextRequest, NextResponse } from 'next/server';

const UPSTREAM = 'http://47.237.162.225:8000/convert/pdf-to-md?returnType=json&extractMode=auto&clean=none';
const TIMEOUT_MS = 180_000;

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
	const reqId = Math.random().toString(36).slice(2, 8);
	try {
		const form = await req.formData();
		const file = form.get('file');
		if (!file || !(file instanceof Blob)) {
			return NextResponse.json({ success: false, error: '缺少文件字段 file', reqId }, { status: 400 });
		}

		// 重新构造 FormData 以确保边界头由 fetch 正确设置
		const upstreamForm = new FormData();
		// 传递原始文件名与类型
		const filename = (file as any)?.name || 'upload.pdf';
		upstreamForm.append('file', file, filename);

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

		const res = await fetch(UPSTREAM, {
			method: 'POST',
			headers: { accept: 'application/json' },
			body: upstreamForm,
			signal: controller.signal,
		});

		clearTimeout(timeout);
		const ct = res.headers.get('content-type') || '';
		if (!res.ok) {
			const text = await res.text().catch(()=> '');
			return NextResponse.json({ success: false, status: res.status, message: text?.slice(0, 2000), reqId }, { status: 502 });
		}
		if (ct.includes('application/json')) {
			const json = await res.json().catch(()=>({}));
			return NextResponse.json({ success: true, data: json, reqId });
		}
		const text = await res.text().catch(()=> '');
		return NextResponse.json({ success: true, raw: text, note: '上游返回非JSON，原样透传', reqId });
	} catch (err: any) {
		const isAbort = err?.name === 'AbortError';
		return NextResponse.json({ success: false, error: isAbort ? '請求超時' : String(err?.message || err), reqId }, { status: 500 });
	}
} 