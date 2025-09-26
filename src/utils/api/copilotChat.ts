import { GET, POST } from './request';

export interface ConversationItem {
	id: string;
	title: string;
	status?: string;
	lastMessageAt?: string;
	stats?: { messageCount: number; tokenUsed?: number };
	createdAt?: string;
	updatedAt?: string;
}

export interface MessageItem {
	id: string;
	role: 'user' | 'assistant' | 'system' | 'tool';
	content: { text?: string; blocks?: any[] };
	createdAt: string;
}

export const copilotApi = {
	async listConversations(limit = 50) {
		const r = await GET<{ items: ConversationItem[] }>('/api/innox/chat/conversations', { limit });
		if (!(r as any)?.success) throw new Error((r as any)?.error || 'listConversations failed');
		let items: ConversationItem[] = (r as any)?.data?.items || [];
		// 回退：若无 Conversation 数据，尝试从旧 sessions 获取并映射
		if (!items.length) {
			try {
				const s = await GET<{ items: Array<{ id: string; title: string; messageCount: number; lastMessageAt: string; createdAt: string; updatedAt: string; }> }>('/api/innox/chat/sessions', { limit });
				if ((s as any)?.success) {
					const ss = ((s as any)?.data?.items || []) as any[];
					items = ss.map((x) => ({
						id: x.id,
						title: x.title || '新对话',
						status: 'active',
						lastMessageAt: x.lastMessageAt,
						stats: { messageCount: Number(x.messageCount || 0) },
						createdAt: x.createdAt,
						updatedAt: x.updatedAt,
					}));
				}
			} catch {}
		}
		return items;
	},
	async createConversation(title?: string) {
		const r = await POST<{ id: string }>('/api/innox/chat/conversations', { title });
		if (!(r as any)?.success) throw new Error((r as any)?.error || 'createConversation failed');
		return (r as any)?.data?.id || '';
	},
	async updateConversationTitle(convId: string, title: string) {
		const resp = await fetch(`/api/innox/chat/conversations/${encodeURIComponent(convId)}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ title }),
			credentials: 'include',
		});
		if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
		return true;
	},
	async listMessages(convId: string, opts?: { limit?: number; order?: 'asc'|'desc'; cursor?: string; }) {
		const q: any = { limit: String(opts?.limit ?? 50), order: opts?.order ?? 'asc' };
		if (opts?.cursor) q.cursor = opts.cursor;
		const r = await GET<{ items: MessageItem[] }>(`/api/innox/chat/conversations/${encodeURIComponent(convId)}/messages`, q);
		if (!(r as any)?.success) throw new Error((r as any)?.error || 'listMessages failed');
		return (r as any)?.data?.items || [];
	},
	async createUserMessage(convId: string, text: string, interactionId?: string) {
		const r = await POST<MessageItem>(`/api/innox/chat/conversations/${encodeURIComponent(convId)}/messages`, { text, interactionId });
		if (!(r as any)?.success) throw new Error((r as any)?.error || 'createUserMessage failed');
		return ((r as any).data as any) as MessageItem;
	},
	async fetchQuestionGuide(convId: string, options?: { appId?: string; open?: boolean; model?: string; customPrompt?: string; lang?: string; }) {
		const body: any = { appId: options?.appId, questionGuide: { open: options?.open ?? true }, lang: options?.lang };
		if (options?.model) body.questionGuide.model = options.model;
		if (options?.customPrompt) body.questionGuide.customPrompt = options.customPrompt;
		const r = await POST<{ questions: string[] }>(`/api/innox/chat/conversations/${encodeURIComponent(convId)}/question-guide`, body);
		if (!(r as any)?.success) throw new Error((r as any)?.error || 'fetchQuestionGuide failed');
		return (r as any)?.data?.questions || [];
	},
	async streamAnswer(
		convId: string,
		query: string,
		opts: {
			signal?: AbortSignal;
			onStart?: (p:any)=>void;
			onConfig?: (p:{ upstreamOrigin?: string; apiKeyPresent?: boolean; usingEnvUrl?: boolean })=>void;
			onDelta?: (s:string)=>void;
			onDone?: (payload:any)=>void;
			onError?: (msg:string)=>void;
			upstreamUrl?: string;
			responseChatItemId?: string;
			lang?: string;
		} = {}
	) {
		const body: any = { query };
		if (opts.upstreamUrl) body.upstreamUrl = opts.upstreamUrl;
		if (opts.responseChatItemId) body.responseChatItemId = opts.responseChatItemId;
		if (opts.lang) body.lang = opts.lang;
		try {
			const resp = await fetch(`/api/innox/chat/conversations/${encodeURIComponent(convId)}/stream`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body),
				signal: opts.signal,
				credentials: 'include',
			});
			if (!resp.ok || !resp.body) {
				let detail = '';
				try { detail = await resp.text(); } catch {}
				opts.onError?.(`HTTP ${resp.status}${detail ? `: ${detail.slice(0,300)}` : ''}`);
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
					const lines = chunk.split('\n');
					let event = 'message';
					let data = '{}';
					for (const ln of lines) {
						if (ln.startsWith('event:')) event = ln.slice(6).trim();
						if (ln.startsWith('data:')) data = ln.slice(5).trim();
					}
					try {
						const payload = JSON.parse(data || '{}');
						if (event === 'start') opts.onStart?.(payload);
						else if (event === 'config') opts.onConfig?.(payload);
						else if (event === 'delta') opts.onDelta?.(String(payload?.content || ''));
						else if (event === 'done') opts.onDone?.(payload);
						else if (event === 'error') {
							const msg = [payload?.message, payload?.detail, payload?.upstream].filter(Boolean).join(' | ');
							opts.onError?.(msg || 'error');
						}
					} catch {}
				}
			}
		} catch (e) {
			const msg = (e instanceof Error ? e.message : String(e)) || 'fetch failed';
			opts.onError?.(msg);
		}
	}
}; 