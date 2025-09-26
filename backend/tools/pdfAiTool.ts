import { z } from 'zod';
import { StructuredTool } from '@langchain/core/tools';

const NEXTFLOW_API_URL = process.env.NEXTFLOW_API_URL || 'https://nextflowagent.com/api/v1/chat/completions';
const NEXTFLOW_API_KEY = process.env.NextFlowpaf || '';

function buildPayload(url: string, name: string) {
	const systemText = '你是PDF解析器，輸出中文Markdown摘要：標題、時間、主旨結論、關鍵數據(表格)、重要圖表/指標、影響與風險、參考與來源(附原URL)。禁止臆造，如無數據留空小節，總長≤4000字。';
	const userText = '請總結此PDF，抽取關鍵定量信息與表格，保持可追溯。';
	return {
		chatId: `pdf-ai-${Math.random().toString(36).slice(2,8)}`,
		stream: false,
		messages: [
			{ role: 'system', content: [{ type: 'text', text: systemText }] },
			{ role: 'user', content: [ { type: 'file_url', name, url }, { type: 'text', text: userText } ] }
		]
	};
}

export class PdfAiTool extends StructuredTool {
	name = 'pdf_ai' as const;
	description = '使用外部AI接口解析PDF(URL)並輸出Markdown摘要。入參：url、timeoutSec?';
	schema = z.object({ url: z.string().min(10), timeoutSec: z.number().min(1).max(120).optional() });
	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		try {
			if (!NEXTFLOW_API_KEY) return JSON.stringify({ error: 'pdf_ai_key_missing' });
			const url = String(input.url);
			const name = url.split('/').pop() || 'file.pdf';
			const controller = new AbortController();
			const t = setTimeout(()=> controller.abort(), (input.timeoutSec || 45) * 1000);
			try {
				const payload = buildPayload(url, name);
				const r = await fetch(NEXTFLOW_API_URL, { method: 'POST', headers: { 'Authorization': `Bearer ${NEXTFLOW_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: controller.signal } as any);
				const text = await r.text();
				if (!r.ok) return JSON.stringify({ error: `pdf_ai_http_${r.status}`, message: text.slice(0,500) });
				let content: any = text;
				try { const j = JSON.parse(text); content = j?.choices?.[0]?.message?.content ?? j?.data ?? j?.result ?? j?.markdown ?? j; } catch {}
				const out = typeof content === 'string' ? content : JSON.stringify(content);
				return JSON.stringify({ engine: 'nextflow', url, markdown: out });
			} finally { clearTimeout(t); }
		} catch (e: any) { return JSON.stringify({ error: 'pdf_ai_exception', message: String(e?.message || e) }); }
	}
} 