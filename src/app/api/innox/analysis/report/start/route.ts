import { NextRequest, NextResponse } from 'next/server';
import { runGraphReport } from '../../../../../../../backend/ai/graph';
import { requireUserId } from '../../../../../../../backend/auth/verify';
import fs from 'fs';
import path from 'path';
import { isMinioEnabled, uploadBuffer } from '../../../../../../../backend/common/storage/minio';
import { AnalysisReport } from '../../../../../../../backend/models/AnalysisReport';
import { connectDB } from '../../../../../../../backend/common/database';
import { AnalysisJob } from '../../../../../../../backend/models/AnalysisJob';

function injectBase(html: string): string {
  try {
    const hasBase = /<base\s/i.test(html);
    if (hasBase) return html;
    const base = (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_BASE_URL || 'http://localhost:3000/').replace(/(?<!\/)$/, '/');
    return html.replace(/<head>/i, `<head><base href="${base}">`);
  } catch { return html; }
}

// 将 /vendor/* 资源内联为 <style>/<script>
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

    // 如果文中使用了 Chart 但未成功替换 script 标签，则在 </body> 前补上一份
    if (/new\s+Chart\s*\(/.test(out) && !/Chart\.register|chart\.umd\.min\.js/.test(out)) {
      out = out.replace(/<\/body>/i, `<script>${chartJs}</script></body>`);
    }
    return out;
  } catch { return html; }
}

function deriveTitle(symbol: string, prompt: string): string {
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
}

export async function POST(req: NextRequest) {
  try {
    const userId = await requireUserId(req);
    const body = await req.json().catch(()=>({}));
    const symbol = String(body?.symbol || '').trim();
    const prompt = String(body?.prompt || '').trim();
    const range = String(body?.range || '1y');
    const interval = String(body?.interval || '1d');
    const lang = String(body?.lang || 'zh-Hant-HK');
    const noSupervisor = !!body?.noSupervisor;
    const maxSupervisorTurns = body?.maxSupervisorTurns ? Number(body.maxSupervisorTurns) : undefined;
    const maxSteps = body?.maxSteps ? Number(body.maxSteps) : undefined;

    if (!prompt) return NextResponse.json({ success: false, error: 'prompt required' }, { status: 400 });

    await connectDB();
    const jobId = `${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    await (AnalysisJob as any).create({ userId, jobId, symbol, prompt, status: 'queued', progress: 0, step: 'queued', startedAt: new Date() });

    // 后台执行（不依赖响应存活）
    setImmediate(async () => {
      const mark = async (fields: any) => { try { await (AnalysisJob as any).updateOne({ userId, jobId }, { $set: fields }); } catch {} };
      try {
        await mark({ status: 'running', step: 'planner', progress: 5 });
        const hooks = {
          onEvent: (e: any) => {
            try {
              const type = String(e?.type || '');
              // 简单映射进度
              const order = ['planner','research','crawler','data','quant','analytics','risk','merge','writer','review','publishing:done','complete'];
              const idx = Math.max(0, order.findIndex(k => type.startsWith(k)));
              const progress = Math.min(99, Math.round(((idx + 1) / order.length) * 100));
              const step = type.split(':')[0];
              mark({ status: 'running', step, progress });
            } catch {}
          }
        } as any;
        const result:any = await runGraphReport({ symbol: symbol || '', interval, range, lang, prompt, noSupervisor, maxSupervisorTurns, maxSteps } as any, hooks);
        const styledDoc = (result as any)?.artifacts?.styledDoc;
        const docHtmlRaw = styledDoc && String(styledDoc).includes('<html') ? String(styledDoc) : String(result.markdown || '');
        const docHtml = (() => {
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
        const htmlWithBase = injectBase(inlineVendorAssets(String(docHtml || '')));
        const baseName = (symbol || 'report').replace(/[^A-Za-z0-9_.-]/g,'_');
        const htmlName = `${baseName}-${Date.now()}-standalone.html`;
        const outDir = path.join(process.cwd(), 'public', 'reports');
        try { fs.mkdirSync(outDir, { recursive: true }); } catch {}
        const abs = path.join(outDir, htmlName);
        let publicUrl: string | undefined = `/reports/${htmlName}`;
        try { fs.writeFileSync(abs, htmlWithBase, 'utf8'); } catch { publicUrl = undefined; }
        let objectPath = `/reports/${htmlName}`;
        try {
          if (isMinioEnabled()) {
            objectPath = `innox-stocksettings/reports/${baseName}/${Date.now()}.html`;
            const up = await uploadBuffer(objectPath, Buffer.from(htmlWithBase, 'utf8'), 'text/html');
            publicUrl = up.publicUrl;
          }
        } catch {}
        // 写库
        try {
          if (publicUrl) {
            const derivedTitle = deriveTitle(symbol, prompt);
            const doc:any = await (AnalysisReport as any).create({ userId, reportId: htmlName, title: derivedTitle, symbol: symbol || '', objectPath, bucket: process.env.MINIO_BUCKET || 'innox', publicUrl, size: Buffer.byteLength(String(htmlWithBase||''), 'utf8') });
            await mark({ status: 'succeeded', progress: 100, step: 'complete', finishedAt: new Date(), reportId: doc?.reportId || htmlName });
          } else {
            await mark({ status: 'failed', progress: 100, step: 'complete', finishedAt: new Date(), error: 'write_failed' });
          }
        } catch (e:any) {
          await mark({ status: 'failed', progress: 100, step: 'complete', finishedAt: new Date(), error: String(e?.message || e) });
        }
      } catch (e:any) {
        await mark({ status: 'failed', progress: 100, step: 'complete', finishedAt: new Date(), error: String(e?.message || e) });
      }
    });

    return NextResponse.json({ success: true, jobId });
  } catch (e:any) {
    const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
  }
} 