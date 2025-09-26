import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";
import fs from 'fs';
import path from 'path';

function ensureDir(p: string) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }

export class ReportPptxTool extends StructuredTool {
	name = "report_pptx" as const;
	description = "將結構化內容導出為 PowerPoint (.pptx)。優先使用 pptxgenjs，若不可用則回退為 .html。返回 { url }";
	schema = z.object({
		title: z.string().optional(),
		slides: z.array(z.object({
			heading: z.string().optional(),
			bullets: z.array(z.string()).optional(),
			markdown: z.string().optional(),
			images: z.array(z.object({ url: z.string(), w: z.number().optional(), h: z.number().optional() })).optional(),
		})).default([]),
		symbol: z.string().optional()
	});

	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		const outDir = path.join('public', 'reports');
		ensureDir(outDir);
		const base = (input.symbol || 'report').replace(/[^A-Za-z0-9_.-]/g,'_');
		const filename = `${base}-${Date.now()}.pptx`;
		const abs = path.join(outDir, filename);
		try {
			const req: any = eval('require');
			const PptxGenJS = req('pptxgenjs');
			const pptx = new PptxGenJS();
			pptx.layout = 'LAYOUT_WIDE';
			if (input.title) {
				const s = pptx.addSlide();
				s.addText(input.title, { x:1, y:1.5, w:8, h:1, fontSize:28, bold:true });
				if (input.symbol) s.addText(`標的：${input.symbol}`, { x:1, y:2.6, w:8, h:0.6, fontSize:16, color:'666666' });
			}
			for (const slide of input.slides) {
				const s = pptx.addSlide();
				let y = 0.8;
				if (slide.heading) { s.addText(slide.heading, { x:0.8, y, w:8.5, h:0.8, fontSize:22, bold:true }); y += 0.9; }
				if (slide.bullets && slide.bullets.length) {
					s.addText(slide.bullets, { x:1, y, w:8.5, fontSize:16, bullet:true, lineSpacing:16 }); y += Math.min(3, 0.4*slide.bullets.length);
				}
				if (slide.markdown) {
					s.addText(slide.markdown.replace(/[#*_`]/g,'').slice(0, 1200), { x:1, y, w:8.5, fontSize:14 }); y += 1.5;
				}
				if (slide.images) {
					for (const img of slide.images) {
						s.addImage({ path: img.url, x:1, y, w: img.w || 4, h: img.h });
						y += (img.h || 3) + 0.2;
					}
				}
			}
			await pptx.writeFile({ fileName: abs });
			const url = `/reports/${filename}`;
			return JSON.stringify({ url });
		} catch (e) {
			// 回退為 HTML 以確保可下載
			const htmlName = filename.replace(/\.pptx$/i, '.html');
			const htmlAbs = path.join(outDir, htmlName);
			const title = input.title || 'Slides';
			const body = [
				`<h1>${title}</h1>`,
				...input.slides.map(s => `\n<section><h2>${s.heading || ''}</h2>${(s.bullets||[]).map(b=>`<li>${b}</li>`).join('')}<p>${s.markdown||''}</p>${(s.images||[]).map(i=>`<img src="${i.url}" width="${i.w||600}"/>`).join('')}</section>`)
			].join('\n');
			const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title></head><body>${body}</body></html>`;
			fs.writeFileSync(htmlAbs, html, 'utf8');
			const url = `/reports/${htmlName}`;
			return JSON.stringify({ url, fallback: true });
		}
	}
} 