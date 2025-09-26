import { NextRequest, NextResponse } from 'next/server';
import { runMultiAgentReport } from '../../../../../../backend/ai/report';
import { markdownToPdf } from '../../../../../../backend/pdf/render';
import { requireUserId } from '../../../../../../backend/auth/verify';
import { AnalysisReport } from '../../../../../../backend/models/AnalysisReport';
import { connectDB } from '../../../../../../backend/common/database';
import path from 'path';

function deriveTitle(symbol: string, prompt: string): string {
	try {
		const sym = String(symbol || '').trim();
		const p = String(prompt || '').trim().replace(/\s+/g, ' ');
		const tickerMatch = p.match(/(\d{3,6}\.(?:HK|SZ|SH)|[A-Z]{1,6}(?:\.[A-Z]{1,3})?)/i);
		const ticker = sym || (tickerMatch ? tickerMatch[1].toUpperCase() : '');
		const clean = p.replace(/[。.!?？；;:,，]/g, ' ').replace(/\s+/g, ' ').trim();
		let head = clean.slice(0, 24);
		if (head.length < clean.length) head += '…';
		if (ticker) return `${ticker} 分析｜${head}`;
		return `分析｜${head || '投資研究'}`;
	} catch { return '分析報告'; }
}

export async function POST(req: NextRequest) {
	const reqId = Math.random().toString(36).slice(2, 8);
	try {
		// 鉴权：需已登录
		const userId = await requireUserId(req);
		const body = await req.json();
		const symbol = String(body?.symbol || '').trim();
		const prompt = String(body?.prompt || '').trim();
		const market = String(body?.market || '').trim();
		const range = String(body?.range || '1y');
		const interval = String(body?.interval || '1d');
		const lang = String(body?.lang || 'zh-Hant-HK');
		console.log(`[report][${reqId}] input`, { symbol, market, range, interval, lang, promptLen: prompt.length });
		if (!symbol || !prompt) return NextResponse.json({ success: false, error: '缺少 symbol 或 prompt', reqId }, { status: 400 });

		const { markdown, artifacts } = await runMultiAgentReport({ symbol, market, prompt, range, interval, lang });
		console.log(`[report][${reqId}] markdown_len`, markdown?.length || 0);
		const pdf = await markdownToPdf(markdown, { filename: `${symbol.replace(/[^A-Za-z0-9_.-]/g,'_')}-${Date.now()}.pdf` });
		console.log(`[report][${reqId}] pdf_done`, pdf.publicUrl);
		// 同步写入 AnalysisReport（以 PDF 链接为主）
		try {
			await connectDB();
			const reportId = path.basename(pdf.filePath);
			const title = deriveTitle(symbol, prompt);
			await (AnalysisReport as any).create({ userId, reportId, title, symbol, objectPath: reportId, publicUrl: pdf.publicUrl });
		} catch (e) { console.warn('[report] save AnalysisReport failed', e); }
		return NextResponse.json({ success: true, data: { markdown, pdfUrl: pdf.publicUrl, artifacts }, reqId });
	} catch (e: any) {
		console.error(`[report][${reqId}] error`, e?.message || e, e?.stack);
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e), reqId }, { status });
	}
} 