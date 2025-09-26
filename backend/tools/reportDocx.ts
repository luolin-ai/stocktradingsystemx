import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";
import fs from 'fs';
import path from 'path';

function ensureDir(p: string) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }

export class ReportDocxTool extends StructuredTool {
  name = "report_docx" as const;
  description = "將 Markdown 或結構化內容導出為 Word (.docx)。優先使用 docx 庫，若不可用則回退為 .html。返回 { url }";
  schema = z.object({
    markdown: z.string().optional(),
    title: z.string().optional(),
    sections: z.array(z.object({ heading: z.string(), body: z.string() })).optional(),
    symbol: z.string().optional()
  });

  async _call(input: z.infer<typeof this.schema>): Promise<string> {
    const outDir = path.join('public', 'reports');
    ensureDir(outDir);
    const base = (input.symbol || 'report').replace(/[^A-Za-z0-9_.-]/g,'_');
    const filename = `${base}-${Date.now()}.docx`;
    const abs = path.join(outDir, filename);
    try {
      const req: any = eval('require');
      const docx = req('docx');
      const { Document, Packer, Paragraph, HeadingLevel, TextRun } = docx;
      const paras: any[] = [];
      if (input.title) paras.push(new Paragraph({ text: input.title, heading: HeadingLevel.TITLE }));
      if (input.markdown) {
        paras.push(new Paragraph({ text: input.markdown }));
      }
      if (Array.isArray(input.sections)) {
        for (const s of input.sections) {
          paras.push(new Paragraph({ text: s.heading, heading: HeadingLevel.HEADING_2 }));
          paras.push(new Paragraph({ children: [new TextRun(String(s.body || ''))] }));
        }
      }
      const doc = new Document({ sections: [{ children: paras }] });
      const buffer = await Packer.toBuffer(doc);
      fs.writeFileSync(abs, buffer);
      const url = `/reports/${filename}`;
      return JSON.stringify({ url });
    } catch (e) {
      const htmlName = filename.replace(/\.docx$/i, '.html');
      const htmlAbs = path.join(outDir, htmlName);
      const title = input.title || 'Report';
      const body = input.markdown || (input.sections || []).map(s => `<h2>${s.heading}</h2><p>${s.body}</p>`).join('\n');
      const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title></head><body><h1>${title}</h1>${body}</body></html>`;
      fs.writeFileSync(htmlAbs, html, 'utf8');
      const url = `/reports/${htmlName}`;
      return JSON.stringify({ url, fallback: true });
    }
  }
} 