// Minimal NextFlow Agent client
// Env: NEXTFLOW_API_URL (default https://nextflowagent.com), NEXTFLOW_API_KEY, NEXTFLOW_APP_ID

const NF_BASE = process.env.NEXTFLOW_API_URL?.replace(/\/$/, '') || 'https://nextflowagent.com';
const NF_KEY = process.env.NEXTFLOW_API_KEY || process.env.NF_API_KEY || '';

async function nfFetch<T>(path: string, init?: RequestInit & { query?: Record<string, any> }) {
  const url = new URL(NF_BASE + path);
  if (init?.query) Object.entries(init.query).forEach(([k, v]) => v !== undefined && url.searchParams.set(k, String(v)));
  const resp = await fetch(url.toString(), {
    method: init?.method || 'GET',
    headers: {
      'Authorization': `Bearer ${NF_KEY}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
    body: init?.body,
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok || (json && json.code && json.code !== 200)) {
    throw new Error(json?.message || `NextFlow HTTP ${resp.status}`);
  }
  return json as T;
}

// Histories
export async function nfGetHistories(params: { appId: string; offset?: number; pageSize?: number; source?: string; }) {
  return nfFetch<{ code: number; message: string; data: { total: number; items: any[] } }>(
    '/api/core/chat/getHistories',
    { method: 'POST', body: JSON.stringify(params) }
  );
}

export async function nfUpdateHistoryTitle(params: { appId: string; chatId: string; customTitle: string; }) {
  return nfFetch<{ code: number; message: string; data: any }>(
    '/api/core/chat/updateHistory',
    { method: 'POST', body: JSON.stringify(params) }
  );
}

export async function nfUpdateHistoryTop(params: { appId: string; chatId: string; top: boolean; }) {
  return nfFetch<{ code: number; message: string; data: any }>(
    '/api/core/chat/updateHistory',
    { method: 'POST', body: JSON.stringify(params) }
  );
}

export async function nfDelHistory(query: { appId: string; chatId: string; }) {
  return nfFetch<{ code: number; message: string }>(
    '/api/core/chat/delHistory',
    { method: 'DELETE', query }
  );
}

export async function nfClearHistories(query: { appId: string; }) {
  return nfFetch<{ code: number; message: string }>(
    '/api/core/chat/clearHistories',
    { method: 'DELETE', query }
  );
}

// Records
export async function nfInit(query: { appId: string; chatId: string; }) {
  return nfFetch<{ code: number; data: { chatId: string; meta?: any; firstMessageId?: string } }>(
    '/api/core/chat/init',
    { method: 'GET', query }
  );
}

export async function nfGetPaginationRecords(params: { appId: string; chatId: string; offset?: number; pageSize?: number; loadCustomFeedbacks?: boolean; }) {
  return nfFetch<{ code: number; data: { total: number; items: any[] } }>(
    '/api/core/chat/getPaginationRecords',
    { method: 'POST', body: JSON.stringify(params) }
  );
}

export async function nfGetResData(query: { appId: string; chatId: string; dataId: string; }) {
  return nfFetch<{ code: number; data: any }>(
    '/api/core/chat/getResData',
    { method: 'GET', query }
  );
}

export async function nfDeleteRecordItem(query: { appId: string; chatId: string; contentId: string; }) {
  return nfFetch<{ code: number; message: string; data: any }>(
    '/api/core/chat/item/delete',
    { method: 'DELETE', query }
  );
}

export async function nfUpdateUserFeedback(params: { appId: string; chatId: string; dataId: string; userGoodFeedback?: 'yes'; userBadFeedback?: 'yes'; }) {
  return nfFetch<{ code: number; message: string; data: any }>(
    '/api/core/chat/feedback/updateUserFeedback',
    { method: 'POST', body: JSON.stringify(params) }
  );
}

// Question guide
export async function nfCreateQuestionGuide(params: { appId: string; chatId: string; questionGuide: { open: boolean; model?: string; customPrompt?: string; } }) {
  return nfFetch<{ code: number; data: { questions: string[] } }>(
    '/api/core/ai/agent/v2/createQuestionGuide',
    { method: 'POST', body: JSON.stringify(params) }
  );
} 