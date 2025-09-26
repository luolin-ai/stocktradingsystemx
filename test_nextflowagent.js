// ab_test_endpoints.js
// 用同一把 Key 分别请求两个域名，快速判断 Key 归属环境 & 是否需要 appId。
// 推荐把 Key 放到环境变量： set "NEXTFLOW_API_KEY=NextFlow-Agents-xxxxx"
// 如果你想顺带测试“带 appId”的情况，设置： set "NEXTFLOW_APP_ID=你的应用ID"

const DEFAULT_URLS = [
    "https://nextflowagent.com/api/v1/chat/completions",
    "https://nextflow.app/api/v1/chat/completions",
];

// ===== 可配置区域 =====
const ENDPOINTS = (process.env.NF_ENDPOINTS || "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
if (ENDPOINTS.length === 0) ENDPOINTS.push(...DEFAULT_URLS);

const CONNECT_TIMEOUT_MS = Number(process.env.TIMEOUT_MS || 60_000);
const INSECURE_TLS = process.env.INSECURE_TLS === "1"; // 仅排查证书问题时使用
// =====================

function sanitizeKey(k) {
    // 只保留可见 ASCII，去掉中文/换行/零宽字符等
    return String(k || "").replace(/[^\x21-\x7E]/g, "").trim();
}

const RAW_KEY =
    process.env.NEXTFLOW_API_KEY ||
    "NextFlow-Agents-vJE5qVJSELcTLyQCDa8jFzFU42geLbRldLXBJkBtNwiDeMkmSjTs87MzQrY"; // 建议用环境变量覆盖
const KEY = sanitizeKey(RAW_KEY);

if (!KEY) {
    console.error("❌ 缺少 NEXTFLOW_API_KEY 环境变量");
    process.exit(1);
}
if (!/^NextFlow-Agents-[A-Za-z0-9]+$/.test(KEY)) {
    console.warn("⚠️ API_KEY 格式看起来不标准，确认是否含有多余字符。已清洗后继续测试…");
}

const BASE_PAYLOAD = {
    chatId: "my_chatId",
    stream: false,
    detail: false,
    variables: {
        uid: "asdfadsfasfd2323",
        groupId: "test_room",
        userName: "张三",
        platform: "企业微信",
        customTitle: "企业微信聊天会话",
    },
    messages: [{ role: "user", content: "导演是谁" }],
};

// 若设置了 NEXTFLOW_APP_ID，则额外测试“带 appId”的 payload
const APP_ID = (process.env.NEXTFLOW_APP_ID || "68b8b5f855b654ae16796ec5").trim();
const PAYLOAD_VARIANTS = [
    { name: "no-appId", body: { ...BASE_PAYLOAD } },
    ...(APP_ID ? [{ name: `with-appId(${APP_ID})`, body: { appId: APP_ID, ...BASE_PAYLOAD } }] : []),
];

// 选用 undici 的全局代理/证书配置（Node 18+ 内置）
async function configureNetwork() {
    if (!INSECURE_TLS && !process.env.HTTPS_PROXY && !process.env.HTTP_PROXY) return;
    try {
        const { setGlobalDispatcher, Agent, ProxyAgent } = await import("node:undici");
        let dispatcher = null;

        // 代理优先
        const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
        if (PROXY) {
            dispatcher = new ProxyAgent({
                uri: PROXY,
                connect: { rejectUnauthorized: !INSECURE_TLS },
            });
            console.log(`[net] 使用代理: ${PROXY}`);
        } else if (INSECURE_TLS) {
            dispatcher = new Agent({ connect: { rejectUnauthorized: false } });
            console.log(`[net] 已关闭 TLS 证书校验（仅排查问题用）`);
        }
        if (dispatcher) setGlobalDispatcher(dispatcher);
    } catch (e) {
        // 某些环境可能无法加载 undici 配置，忽略
        if (INSECURE_TLS) {
            // 兜底：老办法（不如 undici 精确，但对部分场景有效）
            process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
        }
    }
}

function withTimeout(ms) {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(new Error("timeout")), ms);
    return { signal: controller.signal, clear: () => clearTimeout(t) };
}

async function tryOnce(url, body) {
    const headers = {
        "Authorization": `Bearer ${KEY}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "nf-abtest/1.1",
    };

    const { signal, clear } = withTimeout(CONNECT_TIMEOUT_MS);
    try {
        const res = await fetch(url, {
            method: "POST",
            headers,
            body: JSON.stringify(body),
            signal,
        });
        const text = await res.text();

        console.log(`status: ${res.status} ${res.statusText}`);
        // 打印部分响应头（便于定位 CDN/网关/服务）
        const server = res.headers.get("server");
        const via = res.headers.get("via");
        const contentType = res.headers.get("content-type");
        if (server || via || contentType) {
            console.log("headers:", JSON.stringify({ server, via, "content-type": contentType }));
        }
        console.log("body  :", text.slice(0, 2000)); // 截断 2KB

        return { ok: res.ok, status: res.status, text };
    } catch (e) {
        console.log("fetch error:", e?.message || e);
        return { ok: false, error: e };
    } finally {
        clear();
    }
}

(async () => {
    await configureNetwork();

    for (const url of ENDPOINTS) {
        for (const variant of PAYLOAD_VARIANTS) {
            console.log(`\n=== ${url} | payload: ${variant.name} ===`);
            const result = await tryOnce(url, variant.body);

            // 针对常见情况给出提示
            if (!result.ok) {
                if (String(result.status) === "500" && /unAuthApiKey|514/i.test(result.text || "")) {
                    console.log("👉 提示：鉴权失败。请确认这把 Key 是否属于该域名/租户（nextflowagent.com vs nextflow.app），或是否需要换成应用级 App Key。");
                } else if (/timeout|ENOTFOUND|ECONNREFUSED|CERT/gi.test(String(result.error || ""))) {
                    console.log("👉 提示：网络/证书/代理问题。可设置 HTTPS_PROXY/HTTP_PROXY 或 INSECURE_TLS=1 再测（仅排查）。");
                }
            }
        }
    }
})();
