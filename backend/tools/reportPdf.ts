import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";
import { markdownToPdf } from "../pdf/render";

export class ReportPdfTool extends StructuredTool {
  name = "report_pdf" as const;
  description = "將 Markdown 或結構化報告資料生成 PDF。優先使用 markdown，否則組裝 data 為 Markdown。返回 { pdfUrl }";
  schema = z.object({
    markdown: z.string().optional(),
    title: z.string().optional(),
    summary: z.string().optional(),
    insights: z.array(z.string()).optional(),
    risks: z.array(z.string()).optional(),
    recommendation: z.string().optional(),
    symbol: z.string().optional()
  });
  async _call(input: z.infer<typeof this.schema>): Promise<string> {
    try {
      let md = input.markdown?.trim();
      if (!md || md.length < 10) {
        const lines: string[] = [];
        if (input.title) lines.push(`# ${input.title}`);
        if (input.symbol) lines.push(`> 標的：${input.symbol}`);
        if (input.summary) { lines.push(`\n## 摘要`); lines.push(input.summary); }
        if (input.insights?.length) { lines.push(`\n## 重點觀察`); for (const it of input.insights) lines.push(`- ${it}`); }
        if (input.risks?.length) { lines.push(`\n## 風險`); for (const it of input.risks) lines.push(`- ${it}`); }
        if (input.recommendation) { lines.push(`\n## 投資建議`); lines.push(input.recommendation); }
        md = lines.join('\n');
      }
      const fname = `${(input.symbol || 'report').replace(/[^A-Za-z0-9_.-]/g,'_')}-${Date.now()}.pdf`;
      const out = await markdownToPdf(md || '', { filename: fname });
      return JSON.stringify({ pdfUrl: out.publicUrl, filePath: out.filePath });
    } catch (e: any) {
      return JSON.stringify({ error: 'report_pdf_failed', message: String(e?.message || e) });
    }
  }
} 