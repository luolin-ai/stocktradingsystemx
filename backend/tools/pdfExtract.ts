import { z } from 'zod';
import { StructuredTool } from '@langchain/core/tools';

async function fetchArrayBuffer(url: string, timeoutMs: number): Promise<ArrayBuffer> {
	const controller = new AbortController();
	const t = setTimeout(()=> controller.abort(), timeoutMs);
	try {
		const r = await fetch(url, { signal: controller.signal } as any);
		if (!r.ok) throw new Error(`HTTP ${r.status}`);
		return await r.arrayBuffer();
	} finally { clearTimeout(t); }
}

async function parsePdf(buffer: Buffer | Uint8Array): Promise<{ text: string; meta?: any }> {
	// 優先使用 pdf-parse
	try {
		const req: any = eval('require');
		const pdfParse = req('pdf-parse');
		const res = await pdfParse(buffer);
		return { text: String(res?.text || ''), meta: { nPages: res?.numpages, info: res?.info } };
	} catch {}
	// 次選 pdfjs-dist
	try {
		const req: any = eval('require');
		const pdfjs = req('pdfjs-dist');
		const getDocument = pdfjs.getDocument || pdfjs.default?.getDocument;
		if (!getDocument) throw new Error('pdfjs getDocument not found');
		const doc = await getDocument({ data: buffer as any }).promise;
		let text = '';
		const n = doc.numPages || 0;
		for (let i=1; i<=n; i++) {
			const page = await doc.getPage(i);
			const content = await page.getTextContent();
			text += content.items.map((it:any)=> it.str || '').join(' ') + '\n';
		}
		try { await (doc as any).destroy?.(); } catch {}
		return { text, meta: { nPages: n } };
	} catch {}
	return { text: '' };
}

export class PdfExtractTool extends StructuredTool {
	name = 'pdf_extract' as const;
	description = '下載並解析 PDF 文本（URL），返回純文本。入參：url、timeoutSec?';
	schema = z.object({ url: z.string().min(10), timeoutSec: z.number().min(1).max(120).optional() });
	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		try {
			const timeoutMs = (input.timeoutSec || 30) * 1000;
			const ab = await fetchArrayBuffer(input.url, timeoutMs);
			const buf = Buffer.from(ab as any);
			const parsed = await parsePdf(buf);
			return JSON.stringify({ engine: 'pdf', url: input.url, text: parsed.text, meta: parsed.meta });
		} catch (e: any) {
			return JSON.stringify({ error: 'pdf_extract_exception', message: String(e?.message || e) });
		}
	}
} 