import { NextRequest, NextResponse } from 'next/server';

function getDispatcher(): any | undefined {
  const proxyUrl = process.env.YF_HTTP_PROXY; // 仅允许项目自定义代理变量
  if (!proxyUrl) return undefined;
  try {
    const req = (eval('require') as NodeRequire);
    const undici: any = req('undici');
    if (undici?.ProxyAgent) return new undici.ProxyAgent(proxyUrl);
  } catch {}
  return undefined;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const count = Number(searchParams.get('count') || '5');
    const lang = searchParams.get('lang') || 'zh-Hant-HK';
    const region = searchParams.get('region') || 'HK';
    const timeoutMs = Number(searchParams.get('timeoutMs') || '20000');

    const hosts = [
      'https://query1.finance.yahoo.com',
      'https://query2.finance.yahoo.com',
    ];

    const dispatcher = getDispatcher();
    const maxAttempts = Number(process.env.YF_RETRIES || 2);
    let lastErr: any = null;

    for (const host of hosts) {
      const url = new URL('/ws/screeners/v1/finance/screener/discover', host);
      url.searchParams.set('count', String(Math.max(1, Math.min(25, isFinite(count) ? count : 5))));
      url.searchParams.set('formatted', 'true');
      url.searchParams.set('modules', 'neo_investment_ideas');
      url.searchParams.set('lang', lang);
      url.searchParams.set('region', region);
      url.searchParams.set('source', 'cosaic');
      url.searchParams.set('corsDomain', 'finance.yahoo.com');

      let attempt = 0;
      while (attempt <= maxAttempts) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const resp = await fetch(url.toString(), {
            signal: controller.signal,
            headers: {
              'Accept': 'application/json',
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
              'Accept-Language': lang,
              'Referer': 'https://finance.yahoo.com/'
            },
            ...(dispatcher ? { dispatcher } : {}),
          } as any);
          const text = await resp.text();
          if (!resp.ok) {
            if (resp.status >= 500 && attempt < maxAttempts) {
              const backoff = Math.pow(2, attempt) * 500;
              await new Promise(r => setTimeout(r, backoff));
              attempt += 1; continue;
            }
            lastErr = new Error(`Yahoo error ${resp.status}: ${text.slice(0,300)}`);
            break; // 下一個 host
          }
          const json = JSON.parse(text);
          return NextResponse.json({ success: true, data: json });
        } catch (e: any) {
          lastErr = e;
          const msg = String(e?.message || e).toLowerCase();
          if ((/timeout|abort|network|failed|und_err_connect_timeout/).test(msg) && attempt < maxAttempts) {
            const backoff = Math.pow(2, attempt) * 500;
            await new Promise(r => setTimeout(r, backoff));
            attempt += 1; continue;
          }
          break; // 下一個 host
        } finally {
          clearTimeout(timer);
        }
      }
    }
    // 回退：返回200 + 空结构，避免前端报错
    return NextResponse.json({ success: true, data: { finance: { result: [] }, fallback: true, error: String(lastErr?.message || lastErr || '') } });
  } catch (error: any) {
    // 回退：返回200 + 空结构
    return NextResponse.json({ success: true, data: { finance: { result: [] }, fallback: true, error: String(error?.message || error) } });
  }
} 