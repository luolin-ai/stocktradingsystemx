import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../../backend/middleware/database';
import { requireUserId } from '../../../../../../../backend/auth/verify';
import Conversation from '../../../../../../../backend/models/Conversation';
import Message from '../../../../../../../backend/models/Message';

export const runtime = 'nodejs';

const NEXTFLOW_API_URL = process.env.NEXTFLOW_API_URL || '';
const NEXTFLOW_API_KEY = process.env.NEXTFLOW_API_KEY || process.env.NF_API_KEY || '';
const UPSTREAM_TIMEOUT_MS = Number(process.env.NEXTFLOW_TIMEOUT_MS || process.env.UPSTREAM_TIMEOUT_MS || '25000');
const DEFAULT_SYSTEM_PROMPT = '請嚴格鏡像用戶語言與文字：若為繁體中文，用繁體作答；若為簡體中文，用簡體作答；若為英文，用英文作答。不要解釋此規則。';

function isValidHttpUrl(url: string): boolean {
	try { const u = new URL(url); return u.protocol === 'http:' || u.protocol === 'https:'; } catch { return false; }
}

function extractConvId(url: string): string | null {
	try {
		const path = new URL(url).pathname;
		const m = path.match(/\/conversations\/([^/]+)\/stream/i);
		return m ? decodeURIComponent(m[1]) : null;
	} catch { return null; }
}

function isValidObjectId(id: string): boolean {
	return /^[0-9a-fA-F]{24}$/.test(id);
}

function encode(data: any) { return `data: ${JSON.stringify(data)}\n\n`; }

export const POST = withDatabase({})(async (req: NextRequest) => {
	try {
		const userId = await requireUserId(req);
		const convId = extractConvId(req.url);
		if (!convId) return NextResponse.json('缺少会话ID', { status: 400 }) as any;
		if (!isValidObjectId(convId)) return NextResponse.json('会话ID格式不正确', { status: 400 }) as any;
		const conv = await (Conversation as any).findOne({ _id: convId, userId, status: { $ne: 'deleted' } }).lean();
		if (!conv) return NextResponse.json('会话不存在', { status: 404 }) as any;
		let body: any = {};
		try { body = await req.json(); } catch {}
		const query = String(body?.query || '');
		if (!query) return NextResponse.json('缺少 query', { status: 400 }) as any;

		// 允许通过 body.upstreamUrl 覆盖上游地址（便于配置/测试），需为 http/https
		const upstreamUrlRaw = String(body?.upstreamUrl || '').trim();
		const upstreamUrl = isValidHttpUrl(upstreamUrlRaw) ? upstreamUrlRaw : NEXTFLOW_API_URL;
		const usingEnvUrl = Boolean(NEXTFLOW_API_URL && NEXTFLOW_API_URL.trim());
		const apiKeyPresent = Boolean(NEXTFLOW_API_KEY);

		if (!upstreamUrl) {
			return NextResponse.json({ success: false, error: '未配置上游地址' }, { status: 500 }) as any;
		}

		const systemPrompt = process.env.COPILOT_SYSTEM_PROMPT || DEFAULT_SYSTEM_PROMPT;
		const localeHint = req.headers.get('accept-language') || '';
		// nextflow 可选参数：responseChatItemId（唯一，<250）。若前端未提供，则生成一个 UUID，并在本地消息中保存到 interactionId
		const responseChatItemId: string = typeof body?.responseChatItemId === 'string' && body.responseChatItemId.trim()
			? String(body.responseChatItemId).slice(0, 240)
			: (globalThis.crypto?.randomUUID?.() || `msg_${Date.now()}`);

		const stream = new ReadableStream({
			start(controller) {
				const send = (event: string, payload?: any) => {
					controller.enqueue(`event: ${event}\n` + encode(payload ?? {}));
				};
				send('start', { convId, userId });
				// 回传基础配置，方便前端提示/诊断（不包含敏感信息）
				try {
					const origin = new URL(upstreamUrl).origin;
					send('config', { upstreamOrigin: origin, apiKeyPresent, usingEnvUrl });
				} catch {}

				(async () => {
					let collected = '';
					try {
						const headers: any = { 'Content-Type': 'application/json' };
						if (NEXTFLOW_API_KEY) headers['Authorization'] = `Bearer ${NEXTFLOW_API_KEY}`;
						const payload = {
							chatId: convId,
							responseChatItemId,
							stream: true,
							detail: false,
							messages: [
								{ role: 'system', content: `${systemPrompt}（用戶語言提示: ${localeHint}）` },
								{ role: 'user', content: query }
							],
							variables: { uid: userId, platform: 'web' },
						};
						const ac = new AbortController();
						const timeout = setTimeout(() => ac.abort(new Error('Upstream timeout')), UPSTREAM_TIMEOUT_MS);
						const resp = await fetch(upstreamUrl, {
							method: 'POST',
							headers,
							body: JSON.stringify(payload),
							signal: ac.signal,
						});
						clearTimeout(timeout);
						if (!resp.ok || !resp.body) {
							let detail = '';
							try { detail = await resp.text(); } catch {}
							send('error', { message: `上游错误 HTTP ${resp.status}`, detail: detail?.slice(0, 500) || '', upstream: upstreamUrl });
							controller.close();
							return;
						}
						const reader = resp.body.getReader();
						const decoder = new TextDecoder();
						let buffer = '';
						while (true) {
							const { value, done } = await reader.read();
							if (done) break;
							buffer += decoder.decode(value, { stream: true });
							let idx;
							while ((idx = buffer.indexOf('\n\n')) !== -1) {
								const chunk = buffer.slice(0, idx).trim();
								buffer = buffer.slice(idx + 2);
								if (!chunk) continue;
								const line = chunk.split('\n').find((l) => l.startsWith('data:')) || '';
								const dataStr = line.slice(5).trim();
								if (!dataStr) continue;
								if (dataStr === '[DONE]') {
									break;
								}
								try {
									const j = JSON.parse(dataStr);
									const delta = j?.choices?.[0]?.delta?.content;
									if (typeof delta === 'string' && delta.length) {
										collected += delta;
										send('delta', { content: delta });
									}
									const finish = j?.choices?.[0]?.finish_reason;
									if (finish === 'stop') {
										break;
									}
								} catch {}
							}
						}
						// 持久化
						const now = new Date();
						const doc = new (Message as any)({ convId, userId, interactionId: responseChatItemId, role: 'assistant', content: { text: collected }, chunksDone: true, createdAt: now });
						await doc.save();
						await (Conversation as any).updateOne({ _id: convId }, { $set: { lastMessageAt: now }, $inc: { 'stats.messageCount': 1 } });
						send('done', { id: String(doc._id) });
						controller.close();
					} catch (e) {
						const msg = String((e as any)?.message || e);
						if (msg.includes('timeout') || msg.includes('aborted')) {
							send('error', { message: '上游请求超时', upstream: upstreamUrl });
						} else {
							send('error', { message: msg, upstream: upstreamUrl });
						}
						controller.close();
					}
				})();
			},
			cancel() {}
		});

		return new NextResponse(stream as any, {
			headers: {
				'Content-Type': 'text/event-stream; charset=utf-8',
				'Cache-Control': 'no-cache, no-transform',
				Connection: 'keep-alive',
				'Access-Control-Allow-Origin': '*',
			},
		}) as any;
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
}); 