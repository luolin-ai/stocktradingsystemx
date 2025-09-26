import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_RANGES = new Set(['1d','5d','1mo','3mo','6mo','1y','2y','5y','10y','ytd','max']);
const DEFAULT_INTERVAL_BY_RANGE: Record<string, string> = {
  '1d': '1m',
  '5d': '5m',
  '1mo': '1d',
  '3mo': '1d',
  '6mo': '1d',
  '1y': '1d',
  '2y': '1d',
  '5y': '1wk',
  '10y': '1mo',
  'ytd': '1d',
  'max': '1mo',
};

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
  const proxyUrl = process.env.YF_HTTP_PROXY; // 仅项目变量
  if (!proxyUrl) return undefined;
  try {
    const undici: any = (eval('require') as NodeRequire)('undici');
    if (undici?.ProxyAgent) return new undici.ProxyAgent(proxyUrl);
  } catch {}
  return undefined;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = (searchParams.get('symbol') || searchParams.get('s') || '').trim();
    if (!symbol) {
      return NextResponse.json({ success: false, error: '缺少 symbol' }, { status: 400 });
    }
    const rangeRaw = (searchParams.get('range') || '1d').trim();
    const range = ALLOWED_RANGES.has(rangeRaw) ? rangeRaw : '1d';
    const interval = (searchParams.get('interval') || DEFAULT_INTERVAL_BY_RANGE[range] || '1d').trim();
    const includePrePost = ((): boolean => {
      const v = searchParams.get('includePrePost');
      if (v == null) return true;
      const s = String(v).toLowerCase();
      return s === '1' || s === 'true' || s === 'yes';
    })();
    const events = (searchParams.get('events') || 'div|split|earn').trim();
    const lang = (searchParams.get('lang') || 'zh-Hant-HK').trim();
    const region = (searchParams.get('region') || 'HK').trim();

    const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`);
    url.searchParams.set('range', range);
    url.searchParams.set('interval', interval);
    url.searchParams.set('includePrePost', includePrePost ? 'true' : 'false');
    url.searchParams.set('events', events);
    url.searchParams.set('lang', lang);
    url.searchParams.set('region', region);
    url.searchParams.set('source', 'cosaic');

    const cfg = loadYahooConfigLocal();
    if (cfg.query) {
      for (const [k, v] of Object.entries(cfg.query)) {
        if (!url.searchParams.has(k)) url.searchParams.set(k, String(v));
      }
    }

    const dispatcher = getDispatcher();
    const maxAttempts = Number(process.env.YF_RETRIES || 2);
    let attempt = 0;
    let lastErr: any = null;

    while (attempt <= maxAttempts) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), Number(process.env.YF_TIMEOUT_MS || 15000));
      try {
        const headers: Record<string, string> = {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
          'Referer': 'https://finance.yahoo.com/',
        };
        if (cfg.headers) Object.assign(headers, cfg.headers);
        const res = await fetch(url.toString(), { signal: controller.signal, headers, ...(dispatcher ? { dispatcher } : {}) } as any);
        const text = await res.text();
        if (!res.ok) {
          if (res.status >= 500 && attempt < maxAttempts) {
            const backoff = Math.pow(2, attempt) * 500;
            await new Promise(r => setTimeout(r, backoff));
            attempt += 1; continue;
          }
          return NextResponse.json({ success: false, error: `Upstream ${res.status} ${res.statusText}`, body: text.slice(0, 1000) }, { status: 502 });
        }
        let data: any;
        try { data = JSON.parse(text); } catch { data = text; }
        return NextResponse.json({ success: true, data });
      } catch (e: any) {
        lastErr = e;
        const msg = String(e?.message || e).toLowerCase();
        if ((/timeout|abort|network|failed|und_err_connect_timeout/).test(msg) && attempt < maxAttempts) {
          const backoff = Math.pow(2, attempt) * 500;
          await new Promise(r => setTimeout(r, backoff));
          attempt += 1; continue;
        }
        break;
      } finally {
        clearTimeout(timeout);
      }
    }
    return NextResponse.json({ success: false, error: String(lastErr?.message || lastErr || 'unknown error') }, { status: 502 });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const isAbort = /aborted|timeout|AbortError/i.test(msg);
    return NextResponse.json({ success: false, error: isAbort ? 'Yahoo 请求超时' : msg }, { status: isAbort ? 504 : 500 });
  }
} 