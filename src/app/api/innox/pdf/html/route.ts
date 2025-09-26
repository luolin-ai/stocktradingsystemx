import { NextRequest, NextResponse } from 'next/server';
import { htmlToPdf } from '@/../backend/pdf/render';

export async function POST(req: NextRequest) {
	const reqId = Math.random().toString(36).slice(2,8);
	try {
		const body = await req.json().catch(()=>({}));
		const html = String(body?.html || '');
		const filename = String(body?.filename || `front-${Date.now()}.pdf`).replace(/[^A-Za-z0-9_.-]/g,'_');
		if (!html) return NextResponse.json({ success: false, error: '缺少 html', reqId }, { status: 400 });
		// 生成 PDF（返回 Buffer），落盤到 public/reports 再返回 URL
		const buf = await htmlToPdf(html);
		const outDir = 'public/reports';
		const abs = require('path').join(process.cwd(), outDir, filename);
		await require('fs').promises.mkdir(require('path').dirname(abs), { recursive: true });
		await require('fs').promises.writeFile(abs, buf);
		const url = `/${outDir}/${filename}`.replace(/\\/g,'/');
		return NextResponse.json({ success: true, url, reqId });
	} catch (e:any) {
		return NextResponse.json({ success: false, error: String(e?.message||e), reqId }, { status: 500 });
	}
} 