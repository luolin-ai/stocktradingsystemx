import { initializeApp } from './init';

// ---- Global HTTP stability: keep-alive + retrying fetch (to avoid ECONNRESET) ----
// Use dynamic import to avoid type issues if undici types are not present
let __httpLayerInitialized = false as boolean;
function setupGlobalHttpLayer() {
	if (__httpLayerInitialized) return;
	try {
		// eslint-disable-next-line @typescript-eslint/no-var-requires
		const undici = require('undici');
		const { Agent, setGlobalDispatcher, fetch: undiciFetch } = undici || {};
		if (Agent && setGlobalDispatcher) {
			setGlobalDispatcher(
				new Agent({
					keepAliveTimeout: 10_000,
					keepAliveMaxTimeout: 15_000,
					connections: 128,
				})
			);
		}

		const RETRIES = Number(process.env.HTTP_RETRY || 3);
		const TIMEOUT_MS = Number(process.env.HTTP_TIMEOUT_MS || 15_000);

		async function fetchWithRetry(input: any, init?: any, tries = RETRIES) {
			let attempt = 0;
			let lastErr: any;
			while (attempt < tries) {
				attempt++;
				const ac = new AbortController();
				const timeout = setTimeout(() => ac.abort(), TIMEOUT_MS);
				try {
					const res = await (undiciFetch || globalThis.fetch)(input, {
						...init,
						signal: (init && init.signal) ? init.signal : ac.signal,
					});
					clearTimeout(timeout);
					if (!res || !('ok' in res)) return res;
					if (res.ok) return res;
					// 5xx 重試
					if (res.status >= 500 && attempt < tries) {
						const backoff = Math.min(2000 * 2 ** (attempt - 1), 8000) + Math.random() * 300;
						await new Promise((r) => setTimeout(r, backoff));
						continue;
					}
					return res; // 非 5xx 直接返回呼叫方處理
				} catch (e: any) {
					clearTimeout(timeout);
					lastErr = e;
					const code = e?.code || e?.cause?.code || '';
					// 常見連線錯誤重試：ECONNRESET/ETIMEDOUT/UND_ERR_CONNECT_TIMEOUT 等
					if (attempt < tries && /ECONNRESET|ETIMEDOUT|UND_ERR_/.test(String(code))) {
						const backoff = Math.min(2000 * 2 ** (attempt - 1), 8000) + Math.random() * 300;
						await new Promise((r) => setTimeout(r, backoff));
						continue;
					}
					throw e;
				}
			}
			throw lastErr;
		}

		// 安裝到全局 fetch（保持原有簽名）
		const originalFetch = globalThis.fetch?.bind(globalThis) || undiciFetch;
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		(globalThis as any).fetch = (input: any, init?: any) => fetchWithRetry(input, init);
		// 保留一份以便其他地方需要
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		(globalThis as any).__originalFetch__ = originalFetch;
		__httpLayerInitialized = true;
	} catch {
		// ignore: 環境不支持 undici，繼續使用原生 fetch
	}
}
setupGlobalHttpLayer();

// 全局只执行一次
declare global {
  // eslint-disable-next-line no-var
  var __app_bootstraped__: boolean | undefined;
  // eslint-disable-next-line no-var
  var __app_bootstrap_promise__: Promise<void> | undefined;
}

const g = globalThis as any;

if (!g.__app_bootstraped__) {
  if (!g.__app_bootstrap_promise__) {
    g.__app_bootstrap_promise__ = (async () => {
      try {
        await initializeApp({ initDatabase: true, validateConnections: true, startMonitoring: true });
        g.__app_bootstraped__ = true;
      } catch (e) {
        // 启动失败不阻塞后续模块加载，日志已在 initializeApp 内部记录
      } finally {
        g.__app_bootstrap_promise__ = undefined;
      }
    })();
  }
}

export {}; 