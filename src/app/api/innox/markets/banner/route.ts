import { NextRequest, NextResponse } from 'next/server';

const BASE = 'https://finance.pae.baidu.com/api/getbanner?finClientType=pc';

// 简单内存缓存（按 market 维度缓存）
const cache = new Map<string, { ts: number; payload: any }>();
const TTL_MS = 60_000; // 60s

function getDispatcher(): any | undefined {
  const proxyUrl = process.env.BAIDU_HTTP_PROXY;
  if (!proxyUrl) return undefined;
  try {
    const undici: any = (eval('require') as NodeRequire)('undici');
    if (undici?.ProxyAgent) return new undici.ProxyAgent(proxyUrl);
  } catch {}
  return undefined;
}

function buildBaiduHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    accept: process.env.BAIDU_ACCEPT || 'application/vnd.finance-web.v1+json',
    'user-agent': process.env.BAIDU_UA || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
    referer: process.env.BAIDU_REFERER || 'https://gushitong.baidu.com/',
    origin: process.env.BAIDU_ORIGIN || 'https://gushitong.baidu.com',
    'accept-language': process.env.BAIDU_ACCEPT_LANGUAGE || 'zh-CN,zh;q=0.9,en;q=0.8',
    'accept-encoding': process.env.BAIDU_ACCEPT_ENCODING || 'gzip, deflate, br, zstd',
    'sec-ch-ua': process.env.BAIDU_SEC_CH_UA || '"Google Chrome";v="141", "Chromium";v="141", "Not?A_Brand";v="8"',
    'sec-ch-ua-platform': process.env.BAIDU_SEC_CH_UA_PLATFORM || '"Windows"',
    'sec-ch-ua-mobile': process.env.BAIDU_SEC_CH_UA_MOBILE || '?0',
    'sec-fetch-site': process.env.BAIDU_SEC_FETCH_SITE || 'same-site',
    'sec-fetch-mode': process.env.BAIDU_SEC_FETCH_MODE || 'cors',
    'sec-fetch-dest': process.env.BAIDU_SEC_FETCH_DEST || 'empty',
    priority: process.env.BAIDU_PRIORITY || 'u=1, i',
    connection: process.env.BAIDU_CONNECTION || 'keep-alive',
    'cache-control': process.env.BAIDU_CACHE_CONTROL || 'no-cache',
  };
  if (process.env.BAIDU_ACS_TOKEN) headers['acs-token'] = process.env.BAIDU_ACS_TOKEN;
  if (process.env.BAIDU_COOKIE) headers['cookie'] = process.env.BAIDU_COOKIE;
  return headers;
}

async function fetchWithRetry(url: string, timeoutMs: number, retries: number) {
  const dispatcher = getDispatcher();
  let attempt = 0;
  let lastErr: any = null;
  while (attempt <= retries) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        method: 'GET',
        headers: buildBaiduHeaders(),
        signal: controller.signal,
        ...(dispatcher ? { dispatcher } : {}),
      } as any);
      if (!resp.ok) {
        const txt = await resp.text();
        if (resp.status >= 500 && attempt < retries) {
          const backoff = Math.pow(2, attempt) * 400;
          await new Promise((r) => setTimeout(r, backoff));
          attempt += 1;
          continue;
        }
        throw new Error(`Baidu ${resp.status}: ${txt.slice(0, 300)}`);
      }
      return await resp.json();
    } catch (e: any) {
      lastErr = e;
      const msg = String(e?.message || e).toLowerCase();
      if ((/timeout|abort|network|failed|und_err_connect_timeout/).test(msg) && attempt < retries) {
        const backoff = Math.pow(2, attempt) * 400;
        await new Promise((r) => setTimeout(r, backoff));
        attempt += 1;
        continue;
      }
      break;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('baidu banner unknown error');
}

export async function GET(_req: NextRequest) {
  try {
    const { searchParams } = new URL(_req.url);
    const market = (searchParams.get('market') || 'america').trim();
    const key = `banner:${market}`;
    const now = Date.now();
    const hit = cache.get(key);
    if (hit && now - hit.ts < TTL_MS) {
      return NextResponse.json({ success: true, data: hit.payload, cached: true });
    }

    const url = `${BASE}&market=${encodeURIComponent(market)}`;
    const timeoutMs = Number(process.env.BAIDU_TIMEOUT_MS || 15_000);
    const retries = Number(process.env.BAIDU_RETRIES || 2);

    const raw = await fetchWithRetry(url, timeoutMs, retries);
    const list = Array.isArray(raw?.Result?.list) ? raw.Result.list : [];

    const clean = list.map((it: any) => {
      const pStr: string = String(it?.p || '');
      const series = pStr
        .split(',')
        .map((s) => Number(s))
        .filter((n) => Number.isFinite(n));
      return {
        code: it?.code,
        name: it?.name,
        exchange: it?.exchange,
        market: it?.market,
        lastPrice: Number(it?.lastPrice),
        ratio: String(it?.ratio || ''),
        increase: String(it?.increase || ''),
        status: String(it?.status || ''),
        series,
        logo: it?.logo?.logo || null,
      };
    });

    const payload = { source: 'baidu', market, asOf: new Date().toISOString(), items: clean };
    cache.set(key, { ts: now, payload });
    return NextResponse.json({ success: true, data: payload, cached: false });
  } catch (err: any) {
    // 回退缓存
    const { searchParams } = new URL(_req.url);
    const market = (searchParams.get('market') || 'america').trim();
    const key = `banner:${market}`;
    const now = Date.now();
    const hit = cache.get(key);
    if (hit && now - hit.ts < TTL_MS) {
      return NextResponse.json({ success: true, data: hit.payload, stale: true });
    }
    return NextResponse.json({ success: false, error: '上游错误', details: String(err?.message || err) }, { status: 502 });
  }
} 