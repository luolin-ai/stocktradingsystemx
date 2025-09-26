export async function localPdfToMarkdown(buffer: Buffer, filename: string, options?: { timeoutMs?: number; endpoint?: string }): Promise<string> {
  const endpoint = options?.endpoint || 'http://47.237.162.225:8000/convert/pdf-to-md?returnType=json&extractMode=auto&clean=none';
  const timeoutMs = options?.timeoutMs ?? 120000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const form = new FormData();
    // 使用 Uint8Array 作为 BlobPart，避免 SharedArrayBuffer 的联合类型
    const uint8 = new Uint8Array(buffer);
    const blob = new Blob([uint8], { type: 'application/pdf' });
    form.append('file', blob, filename);

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { accept: 'application/json' },
      body: form,
      signal: ctrl.signal
    });
    const ct = res.headers.get('content-type') || '';
    const txt = await res.text();
    if (!res.ok) throw new Error(`local pdf service ${res.status} ${txt}`);
    // returnType=text 可能返回纯文本，也可能是 json 包裹
    if (ct.includes('application/json')) {
      try {
        const j = JSON.parse(txt);
        return String(j?.data || j?.result || j?.markdown || j || '');
      } catch {
        return txt;
      }
    }
    return txt;
  } finally {
    clearTimeout(timer);
  }
} 