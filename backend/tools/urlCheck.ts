import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";

async function checkUrl(url: string, timeoutMs: number): Promise<{ url: string; ok: boolean; status: number; finalUrl?: string }> {
	const controller = new AbortController();
	const t = setTimeout(()=> controller.abort(), timeoutMs);
	try {
		// Try HEAD first
		let r: Response | null = null;
		try { r = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: controller.signal } as any); } catch {}
		if (!r || !r.ok || (r.status >= 400)) {
			try { r = await fetch(url, { method: 'GET', redirect: 'follow', signal: controller.signal } as any); } catch {}
		}
		if (!r) return { url, ok: false, status: 0 };
		return { url, ok: r.ok, status: r.status, finalUrl: (r as any)?.url };
	} catch (e) {
		return { url, ok: false, status: 0 };
	} finally { clearTimeout(t); }
}

export class UrlCheckTool extends StructuredTool {
	name = "url_check" as const;
	description = "檢查URL是否可達（HEAD/GET+超時），返回每個URL的ok與HTTP狀態。入參：urls[], timeoutSec?";
	schema = z.object({ urls: z.array(z.string().url()).min(1).max(100), timeoutSec: z.number().min(1).max(30).optional() });
	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		const timeoutMs = Math.max(2000, Math.min(10000, (input.timeoutSec || 6) * 1000));
		const unique = Array.from(new Set(input.urls)).slice(0, 100);
		const results: any[] = [];
		for (const u of unique) {
			try { results.push(await checkUrl(u, timeoutMs)); } catch { results.push({ url: u, ok: false, status: 0 }); }
		}
		return JSON.stringify({ results });
	}
} 