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

// 简易内存缓存：按 region 维度缓存最近一次成功结果
const markettimeCache = new Map<string, { ts: number; data: any }>();
const MARKETTIME_TTL_MS = Number(process.env.YF_MARKETTIME_TTL_MS || 5 * 60_000);

async function fetchMarketTime(region: string, timeoutMs: number, lang: string) {
  const cfg = loadYahooConfigLocal();
  const dispatcher = getDispatcher();
  const maxAttempts = Number(process.env.YF_RETRIES || 2);
  const hosts = [
    'https://query1.finance.yahoo.com',
    'https://query2.finance.yahoo.com',
  ];
  let lastErr: any = null;

  for (const host of hosts) {
    const url = new URL('/v6/finance/markettime', host);
    url.searchParams.set('formatted', 'true');
    url.searchParams.set('key', 'finance');
    url.searchParams.set('lang', lang);
    url.searchParams.set('region', region);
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
          break; // 下一個 host
        }
        return JSON.parse(text);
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
  throw lastErr || new Error('markettime unknown error');
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const timeoutMs = Number(searchParams.get('timeoutMs') || '20000');
    const regionsParam = (searchParams.get('regions') || 'HK,US').toUpperCase();
    const regions = regionsParam.split(',').map(s => s.trim()).filter(Boolean);
    const lang = searchParams.get('lang') || 'zh-Hant-HK';

    const now = Date.now();
    const results: Record<string, any> = {};

    const settled = await Promise.allSettled(regions.map(async (r) => {
      const data = await fetchMarketTime(r, timeoutMs, lang);
      // 成功则写缓存
      markettimeCache.set(r, { ts: now, data });
      return { region: r, data };
    }));

    for (const s of settled) {
      if (s.status === 'fulfilled') {
        const { region, data } = s.value as any;
        results[region] = data;
      } else {
        // 回退到缓存（在 TTL 内）
        const err: any = s.reason;
        const region = String(err?.region || '').toUpperCase();
        // 如果 Promise 抛错里没有 region，则无法从 reason 获取，尝试从 regions 顺序对应补全
        let fallbackRegion = region || undefined;
        if (!fallbackRegion && typeof (s as any).index === 'number') {
          const idx = (s as any).index as number;
          fallbackRegion = regions[idx];
        }
        const key = fallbackRegion && regions.includes(fallbackRegion) ? fallbackRegion : undefined;
        if (key) {
          const hit = markettimeCache.get(key);
          if (hit && now - hit.ts <= MARKETTIME_TTL_MS) {
            results[key] = hit.data;
            continue;
          }
          // 没有缓存则给出空结构，避免前端崩溃
          results[key] = { finance: { marketTimes: [] } };
        }
      }
    }

    return NextResponse.json({ success: true, data: results });
  } catch (error: any) {
    // 整体失败时，尝试返回所有地区的缓存（如果可用）
    const allCached: Record<string, any> = {};
    const now = Date.now();
    for (const [k, v] of markettimeCache.entries()) {
      if (now - v.ts <= MARKETTIME_TTL_MS) allCached[k] = v.data;
    }
    if (Object.keys(allCached).length > 0) {
      return NextResponse.json({ success: true, data: allCached, stale: true });
    }
    return NextResponse.json({ success: false, error: String(error?.message || error) }, { status: 502 });
  }
} 