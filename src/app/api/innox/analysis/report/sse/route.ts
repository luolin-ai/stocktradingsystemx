import { NextRequest } from 'next/server';
import { runGraphReport } from '../../../../../../../backend/ai/graph';
import { requireUserId } from '../../../../../../../backend/auth/verify';
import fs from 'fs';
import path from 'path';
import { isMinioEnabled, uploadBuffer } from '../../../../../../../backend/common/storage/minio';
import { TradingReport } from '../../../../../../../backend/models/TradingReport';
import { AnalysisReport } from '../../../../../../../backend/models/AnalysisReport';
import { connectDB } from '../../../../../../../backend/common/database';


function encode(data: any) { return `data: ${JSON.stringify(data)}\n\n`; }

function mdToHtml(md: string): string {
  const lines = String(md || '').split(/\r?\n/);
  const html: string[] = [];
  let inList = false;
  const linkify = (s: string) => {
    // markdown links [text](url)
    let t = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1<\/a>');
    // bare URLs
    t = t.replace(/(?<!\]\()\bhttps?:\/\/[^\s)]+/g, (m) => `<a href="${m}" target="_blank" rel="noopener noreferrer">${m}<\/a>`);
    return t;
  };
  for (let raw of lines) {
    let line = raw.trimEnd();
    if (!line) { if (inList) { html.push('</ul>'); inList=false; } html.push('<p></p>'); continue; }
    // headings
    if (/^#{1,6}\s+/.test(line)) {
      const m = line.match(/^(#+)\s+(.*)$/)!; const level = Math.min(6, m[1].length); let text = m[2];
      text = linkify(text.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*(?!\s)(.+?)\*/g,'<em>$1</em>'));
      if (inList) { html.push('</ul>'); inList=false; }
      html.push(`<h${level}>${text}</h${level}>`);
      continue;
    }
    // list item
    if (/^(-|\*)\s+/.test(line)) {
      if (!inList) { html.push('<ul>'); inList = true; }
      let text = line.replace(/^(-|\*)\s+/, '');
      text = linkify(text.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*(?!\s)(.+?)\*/g,'<em>$1</em>'));
      html.push(`<li>${text}</li>`);
      continue;
    }
    // horizontal rule
    if (/^\s*---+\s*$/.test(line)) { if (inList) { html.push('</ul>'); inList=false; } html.push('<hr/>'); continue; }
    // paragraph with inline formatting
    line = linkify(line.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*(?!\s)(.+?)\*/g,'<em>$1</em>'));
    html.push(`<p>${line}</p>`);
  }
  if (inList) html.push('</ul>');
  return html.join('\n');
}

const fileCache: Record<string, string> = {};
function readTextCached(p: string): string {
  try { if (fileCache[p]) return fileCache[p]; const s = fs.readFileSync(p, 'utf8'); fileCache[p] = s; return s; } catch { return ''; }
}

function injectBase(html: string): string {
  try {
    const hasBase = /<base\s/i.test(html);
    if (hasBase) return html;
    const base = (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_BASE_URL || 'http://localhost:3000/').replace(/(?<!\/)$/, '/');
    return html.replace(/<head>/i, `<head><base href="${base}">`);
  } catch { return html; }
}

function inlineVendorAssets(html: string): string {
  try {
    const read = (p: string) => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };
    const vendorDir = path.join(process.cwd(), 'public', 'vendor');
    const tailwind = read(path.join(vendorDir, 'tailwind-2.2.19.min.css'));
    const fonts = read(path.join(vendorDir, 'fonts.css'));
    const theme = read(path.join(vendorDir, 'report-theme.css'));
    const chartJs = read(path.join(vendorDir, 'chart.umd.min.js'));

    let out = String(html || '');
    if (tailwind) out = out.replace(/<link[^>]+href=["']\/vendor\/tailwind-2\.2\.19\.min\.css["'][^>]*>/i, `<style>${tailwind}</style>`);
    if (fonts) out = out.replace(/<link[^>]+href=["']\/vendor\/fonts\.css["'][^>]*>/i, `<style>${fonts}</style>`);
    if (theme) out = out.replace(/<link[^>]+href=["']\/vendor\/report-theme\.css["'][^>]*>/i, `<style>${theme}</style>`);
    if (chartJs) out = out.replace(/<script[^>]+src=["']\/vendor\/chart\.umd\.min\.js["'][^>]*><\/script>/i, `<script>${chartJs}</script>`);

    if (/new\s+Chart\s*\(/.test(out) && !/Chart\.register|chart\.umd\.min\.js/.test(out)) {
      out = out.replace(/<\/body>/i, `<script>${chartJs}</script></body>`);
    }
    return out;
  } catch { return html; }
}

function renderStyledDoc(markdown: string, title: string): string {
  const body = mdToHtml(markdown);
  const safeTitle = (title || '分析報告').replace(/[<>]/g, '');
  const fontsCss = readTextCached(path.join(process.cwd(), 'public', 'vendor', 'fonts.css'));
  const themeCss = readTextCached(path.join(process.cwd(), 'public', 'vendor', 'report-theme.css'));
  return `<!DOCTYPE html><html lang="zh-Hant">
  <head>
    <meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1"/>
    <title>${safeTitle}</title>
    <style>
      ${fontsCss}
      ${themeCss}
      :root{--fg:#1a202c;--sub:#4a5568;--bd:#e2e8f0;--card:#f9fafb}
      html{font-size:clamp(14px,1.08vw,18px)}
      body{margin:0;font-family:var(--report-font-stack,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,Helvetica,Arial,'Noto Sans',sans-serif);color:var(--fg);background:#fff}
      .container{max-width:52rem;margin:0 auto;padding:1.25rem 1.25rem 2rem}
      h1{font-size:clamp(1.6rem,2.2vw,2.25rem);margin:0 0 .25rem 0}
      .sub{color:var(--sub);font-size:.9rem;margin:0 0 1rem 0}
      article{line-height:1.7}
      h2{font-size:clamp(1.35rem,1.9vw,1.8rem);margin:1.25rem 0 .5rem}
      h3{font-size:clamp(1.1rem,1.4vw,1.4rem);margin:1rem 0 .5rem}
      p{margin:.5rem 0}
      ul{margin:.5rem 0 .5rem 1.2rem;padding:0}
      li{margin:.25rem 0}
      code{background:#f7fafc;border:1px solid var(--bd);padding:.1rem .25rem;border-radius:.25rem}
      hr{border:none;border-top:1px solid var(--bd);margin:1rem 0}
      table{border-collapse:collapse;width:100%;margin:.5rem 0;border:1px solid var(--bd)}
      th,td{border:1px solid var(--bd);padding:.5rem;text-align:left}
      .card{background:var(--card);border:1px solid var(--bd);border-radius:.5rem;padding:1rem;margin:.75rem 0}
      @media (min-width:1024px){.container{padding:1.5rem 2rem 2.5rem}}
    </style>
  </head>
  <body>
    <div class="container">
      <div class="hdr">
        <h1>${safeTitle}</h1>
        <p class="sub">自動生成 · 多智能體協作</p>
      </div>
      <article>
        ${body}
      </article>
    </div>
  </body>
</html>`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = String(searchParams.get('symbol') || '').trim();
    const prompt = String(searchParams.get('prompt') || '').trim();
    const range = String(searchParams.get('range') || '1y');
    const interval = String(searchParams.get('interval') || '1d');
    const lang = String(searchParams.get('lang') || 'zh-Hant-HK');
    const noSupervisor = ['1','true','yes'].includes(String(searchParams.get('noSupervisor') || '').toLowerCase());
    const minimal = ['1','true','yes'].includes(String(searchParams.get('minimal') || '').toLowerCase());
    const maxSupervisorTurns = searchParams.get('maxSupervisorTurns') ? Number(searchParams.get('maxSupervisorTurns')) : undefined;
    const maxSteps = searchParams.get('maxSteps') ? Number(searchParams.get('maxSteps')) : undefined;
    if (!prompt) return new Response('prompt required', { status: 400 });

    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: string, payload?: any) => {
          controller.enqueue(`event: ${event}\n` + encode(payload ?? {}));
        };
        try {
          // 鉴权放到流内部，这样未授权也能下发 error 事件
          let userId: any;
          try { userId = await requireUserId(req); } catch (e) { send('error', { message: 'Unauthorized' }); controller.close(); return; }

          send('start', { symbol: symbol || null });
          const hooks = { onEvent: (e) => send(e.type, e) };
          let result: any = null;
          let docHtmlUrl: string | undefined;
          try {
            result = await runGraphReport({ symbol: symbol || '', interval, range, lang, prompt, noSupervisor, maxSupervisorTurns, maxSteps } as any, hooks);
            let styledDoc = (result as any)?.artifacts?.styledDoc;
            let docHtmlRaw = styledDoc && String(styledDoc).includes('<html') ? String(styledDoc) : String(result.markdown || '');
            // 清理可能的代码围栏 ```html / ```
            let docHtml = (()=>{
              try {
                const s = String(docHtmlRaw || '').trimStart();
                if (s.startsWith('```html')) {
                  const end = s.indexOf('```', 6);
                  return end > 0 ? s.slice(6, end) + s.slice(end + 3) : s.replace(/^```html\s*/i, '');
                }
                if (s.startsWith('```')) {
                  const end = s.indexOf('```', 3);
                  return end > 0 ? s.slice(3, end) + s.slice(end + 3) : s.replace(/^```\s*/i, '');
                }
                return s;
              } catch { return String(docHtmlRaw || ''); }
            })();
            let htmlWithBase = injectBase(inlineVendorAssets(String(docHtml || '')));
            let baseName = (symbol || 'report').replace(/[^A-Za-z0-9_.-]/g,'_');
            let htmlName = `${baseName}-${Date.now()}-standalone.html`;
            let outDir = path.join(process.cwd(), 'public', 'reports');
            try { fs.mkdirSync(outDir, { recursive: true }); } catch {}
            let abs = path.join(outDir, htmlName);
            docHtmlUrl = `/reports/${htmlName}`;
            let objectPath = `/reports/${htmlName}`;
            try { fs.writeFileSync(abs, htmlWithBase, 'utf8'); } catch { docHtmlUrl = undefined; }
            // 尝试上传到 MinIO（成功则再写一次，覆盖为云端链接；唯一索引会避免重复）
            try {
              if (isMinioEnabled()) {
                const minioObjectPath = `innox-stocksettings/reports/${baseName}/${Date.now()}.html`;
                const { publicUrl } = await uploadBuffer(minioObjectPath, Buffer.from(htmlWithBase, 'utf8'), 'text/html');
                docHtmlUrl = publicUrl;
                objectPath = minioObjectPath;
                // 记录数据库（最新报告）- 仅在非 minimal 模式下写入
                try {
                  if (!minimal) {
                    await connectDB();
                    const derivedTitle = (function deriveTitle(symbol: string, prompt: string): string {
                      try {
                        const sym = String(symbol || '').trim();
                        const p = String(prompt || '').trim().replace(/\s+/g, ' ');
                        const tickerMatch = p.match(/(\d{3,6}\.(?:HK|SZ|SH)|[A-Z]{1,6}(?:\.[A-Z]{1,3})?)/i);
                        const ticker = sym || (tickerMatch ? tickerMatch[1].toUpperCase() : '');
                        const clean = p.replace(/[。.!?？；;:,，]/g, ' ').replace(/\s+/g, ' ').trim();
                        let head = clean.slice(0, 24);
                        if (head.length < clean.length) head += '…';
                        if (ticker) return `${ticker} 分析｜${head}`;
                        return `分析｜${head || '投資研究'}`;
                      } catch { return '分析報告'; }
                    })(symbol || '', prompt || '');
                    await (AnalysisReport as any).create({ userId, reportId: htmlName, title: derivedTitle, symbol: symbol || '', objectPath, bucket: process.env.MINIO_BUCKET || 'innox', publicUrl, size: Buffer.byteLength(String(htmlWithBase || ''), 'utf8') });
                  }
                  else {
                    send('log', { data: { message: `Skipping database write in minimal mode` } });
                  }
                } catch {}
              }
            } catch {}
          } catch (e) {
            // 回退为简单样式 HTML，仍然写入本地并返回 URL
            const fallback = injectBase(inlineVendorAssets(renderStyledDoc(String(prompt || ''), symbol || '投資者諮詢指引')));
            const baseName = (symbol || 'report').replace(/[^A-Za-z0-9_.-]/g,'_');
            const htmlName = `${baseName}-${Date.now()}-standalone.html`;
            const outDir = path.join(process.cwd(), 'public', 'reports');
            try { fs.mkdirSync(outDir, { recursive: true }); } catch {}
            const abs = path.join(outDir, htmlName);
            try { fs.writeFileSync(abs, fallback, 'utf8'); docHtmlUrl = `/reports/${htmlName}`; } catch {}
          }

          const tokens = (result as any)?.artifacts?.tokens || { prompt: 0, completion: 0, total: 0 };
          const crawler = (result as any)?.artifacts?.crawler || null;
          const tavily = (globalThis as any).__tavilyStats || { calls: 0, results: 0 };
          send('log', { data: { message: `tokens: total=${tokens.total} prompt=${tokens.prompt} completion=${tokens.completion}` } });
          if (crawler) send('log', { data: { message: `crawler: urls=${crawler.urls} success=${crawler.success} fail=${crawler.fail}` } });
          send('log', { data: { message: `tavily: calls=${tavily.calls} results=${tavily.results}` } });
          // 先下發 result（包含預覽URL），前端可立即展示
          try { send('result', { docHtmlUrl, tokens, crawler, tavily }); } catch {}
          // 僅返回 HTML 與鏈接
          send('complete', { docHtmlUrl, tokens, crawler, tavily });
        } catch (e: any) {
          send('error', { message: String(e?.message || e) });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (e: any) {
    const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
    return new Response(String(e?.message || e), { status });
  }
} 