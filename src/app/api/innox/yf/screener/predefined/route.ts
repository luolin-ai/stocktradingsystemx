import { NextRequest, NextResponse } from 'next/server';

function loadYahooConfigLocal(): { headers?: Record<string, string>; query?: Record<string, string> } {
  try {
    const fs = (eval('require') as NodeRequire)('fs');
    const path = (eval('require') as NodeRequire)('path');
    const defaultPath = path.join(process.cwd(), 'backend', 'config', 'yahoo.json');
    const filePath = process.env.YF_HEADERS_JSON || defaultPath;
    if (fs.existsSync(filePath)) {
      const txt = fs.readFileSync(filePath, 'utf8');
      const json = JSON.parse(txt);
      return {
        headers: json?.headers && typeof json.headers === 'object' ? json.headers : undefined,
        query: json?.query && typeof json.query === 'object' ? json.query : undefined,
      };
    }
  } catch {}
  return {};
}

function getDispatcher(): any | undefined {
  const proxyUrl = process.env.YF_HTTP_PROXY; // 仅允许项目变量
  if (!proxyUrl) return undefined;
  try {
    const undici: any = (eval('require') as NodeRequire)('undici');
    if (undici?.ProxyAgent) return new undici.ProxyAgent(proxyUrl);
  } catch {}
  return undefined;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const scrIds = searchParams.get('scrIds') || 'MOST_ACTIVES';
    const count = Number(searchParams.get('count') || '25');
    const start = Number(searchParams.get('start') || '0');
    const region = searchParams.get('region') || 'US';
    const lang = searchParams.get('lang') || 'zh-Hant-HK';
    const fields = searchParams.get('fields') || 'ticker,symbol,longName,shortName,regularMarketPrice,regularMarketChange,regularMarketChangePercent,regularMarketVolume,averageDailyVolume3Month,marketCap,trailingPE,fiftyTwoWeekRange';
    const timeoutMs = Number(searchParams.get('timeoutMs') || '20000');

    const hosts = [
      'https://query1.finance.yahoo.com',
      'https://query2.finance.yahoo.com',
    ];

    const cfg = loadYahooConfigLocal();
    const dispatcher = getDispatcher();
    const maxAttempts = Number(process.env.YF_RETRIES || 2);
    let lastErr: any = null;

    for (const host of hosts) {
      // 构建 URL
      const url = new URL('/v1/finance/screener/predefined/saved', host);
      url.searchParams.set('count', String(Math.max(1, Math.min(50, isFinite(count) ? count : 25))));
      url.searchParams.set('formatted', 'true');
      url.searchParams.set('scrIds', scrIds);
      url.searchParams.set('sortField', '');
      url.searchParams.set('sortType', '');
      url.searchParams.set('start', String(Math.max(0, isFinite(start) ? start : 0)));
      url.searchParams.set('useRecordsResponse', 'false');
      url.searchParams.set('fields', fields);
      url.searchParams.set('lang', lang);
      url.searchParams.set('region', region);
      url.searchParams.set('source', 'cosaic');
      url.searchParams.set('corsDomain', 'finance.yahoo.com');
      if (cfg.query) {
        for (const [k, v] of Object.entries(cfg.query)) {
          if (!url.searchParams.has(k)) url.searchParams.set(k, String(v));
        }
      }

      let attempt = 0;
      while (attempt <= maxAttempts) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const headers: Record<string, string> = {
            'Accept': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
            'Referer': 'https://finance.yahoo.com/',
            'Accept-Language': lang,
          };
          if (cfg.headers) Object.assign(headers, cfg.headers);

          const resp = await fetch(url.toString(), { signal: controller.signal, headers, ...(dispatcher ? { dispatcher } : {}) } as any);
          const text = await resp.text();
          if (!resp.ok) {
            if (resp.status >= 500 && attempt < maxAttempts) {
              const backoff = Math.pow(2, attempt) * 500;
              await new Promise(r => setTimeout(r, backoff));
              attempt += 1; continue;
            }
            lastErr = new Error(`Yahoo error ${resp.status}: ${text.slice(0,300)}`);
            break; // 切到下一個 host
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
          break; // 切到下一個 host
        } finally {
          clearTimeout(timer);
        }
      }
    }
    // 回退：返回200 + 空结构
    return NextResponse.json({ success: true, data: { finance: { result: [] }, fallback: true, error: String(lastErr?.message || lastErr || '') } });
  } catch (error: any) {
    // 回退：返回200 + 空结构
    return NextResponse.json({ success: true, data: { finance: { result: [] }, fallback: true, error: String(error?.message || error) } });
  }
} 