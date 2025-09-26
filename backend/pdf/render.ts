import fs from 'fs';
import path from 'path';
import { isMinioEnabled, uploadFile } from '../common/storage/minio';

export interface PdfOptions {
  outDir?: string; // 相对项目根目录的输出目录
  filename?: string; // 不含路径
  objectKey?: string; // MinIO 自定义对象键（含目录+文件名）
  objectPrefix?: string; // MinIO 目录前缀（不含文件名）；当未提供 objectKey 时生效
}

function ensureDir(p: string) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }

function withBaseHref(html: string): string {
  const base = process.env.APP_BASE_URL || 'http://localhost:3000/';
  if (/<base\s/i.test(html)) return html;
  return html.replace(/<head>/i, `<head><base href="${base}">`);
}

function resolvePuppeteer(): { lib: any; launchOpts: any } | null {
  try {
    const req: any = eval('require');
    let lib = null as any;
    let usingCore = false;
    try { lib = req('puppeteer'); } catch { try { lib = req('puppeteer-core'); usingCore = true; } catch { lib = null; } }
    if (!lib) return null;
    let executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || '';
    if (!executablePath && usingCore) {
      const candidates = [
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
        `${process.env.USERPROFILE||''}/AppData/Local/Google/Chrome/Application/chrome.exe`,
        'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
      ];
      for (const p of candidates) { try { if (p && fs.existsSync(p)) { executablePath = p; break; } } catch {} }
    }
    const launchOpts:any = { headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] };
    if (executablePath) launchOpts.executablePath = executablePath;
    return { lib, launchOpts };
  } catch { return null; }
}

function basicMdToHtml(md: string): string {
  const lines = String(md || '').split(/\r?\n/);
  const html: string[] = [];
  let inList = false;
  for (let raw of lines) {
    const line = raw.trimEnd();
    if (!line) { if (inList) { html.push('</ul>'); inList=false; } html.push('<p></p>'); continue; }
    if (/^#{1,6}\s+/.test(line)) {
      const m = line.match(/^(#+)\s+(.*)$/)!; const level = Math.min(6, m[1].length); const text = m[2];
      if (inList) { html.push('</ul>'); inList=false; }
      html.push(`<h${level}>${text}</h${level}>`);
      continue;
    }
    if (/^(-|\*)\s+/.test(line)) {
      if (!inList) { html.push('<ul>'); inList = true; }
      const text = line.replace(/^(-|\*)\s+/, '');
      html.push(`<li>${text}</li>`);
      continue;
    }
    if (/^\s*---+\s*$/.test(line)) { if (inList) { html.push('</ul>'); inList=false; } html.push('<hr/>'); continue; }
    html.push(`<p>${line}</p>`);
  }
  if (inList) html.push('</ul>');
  return html.join('\n');
}

function buildStyledHtmlFromMarkdown(markdown: string, title = 'Report'): string {
  const bodyHtml = basicMdToHtml(markdown);
  const safeTitle = String(title || 'Report').replace(/[<>]/g, '');
  return `<!DOCTYPE html><html lang="zh-Hans"><head><meta charset="utf-8"/>
  <title>${safeTitle}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <link rel="stylesheet" href="/vendor/fonts.css" />
  <link rel="stylesheet" href="/vendor/report-theme.css" />
  <style>
    @page { size: A4; margin: 14mm 12mm 16mm 12mm; }
    body{font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, Helvetica, Arial, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft Yahei', 'Noto Sans CJK SC', 'Source Han Sans SC', 'WenQuanYi Micro Hei', 'SimHei', 'SimSun', sans-serif; color:#1a202c; line-height:1.7;}
    h1,h2,h3{color:#2d3748;margin:12px 0; page-break-after: avoid;}
    ul{padding-left:20px; margin: 8px 0;}
    li{margin:6px 0; page-break-inside: avoid;}
    p{margin:8px 0;}
    pre,code{background:#f7fafc;border-radius:4px;padding:2px 4px;}
    hr{border:none;border-top:1px solid #e2e8f0;margin:16px 0}
    .pagebreak { page-break-before: always; }
    table{border-collapse:collapse;width:100%;margin:.5rem 0;border:1px solid #e2e8f0}
    th,td{border:1px solid #e2e8f0;padding:.5rem;text-align:left}
  </style></head><body>
  <article class="report-container">
  ${bodyHtml}
  </article>
  </body></html>`;
}

async function maybeUploadToMinio(localPath: string, objectName: string, objectKey?: string, objectPrefix?: string): Promise<string> {
  if (!isMinioEnabled()) {
    const outDir = path.dirname(localPath).replace(/^public[\\\/]/, '');
    return `/${outDir.replace(/\\/g,'/')}/${path.basename(localPath)}`;
  }
  const dirPrefix = (objectPrefix || 'reports').replace(/^\/+|\/+$/g,'');
  const key = objectKey || `${dirPrefix}/${objectName}`;
  const ct = 'application/pdf';
  const { publicUrl } = await uploadFile(key, localPath, ct);
  return publicUrl;
}

function findCjkFontPath(): string | null {
  const candidates = [
    // Windows
    'C:/Windows/Fonts/msyh.ttc',
    'C:/Windows/Fonts/msyh.ttf',
    'C:/Windows/Fonts/simhei.ttf',
    'C:/Windows/Fonts/simsun.ttc',
    'C:/Windows/Fonts/msjh.ttc',
    // macOS
    '/System/Library/Fonts/PingFang.ttc',
    '/System/Library/Fonts/STHeiti Light.ttc',
    '/System/Library/Fonts/STHeiti Medium.ttc',
    // Linux common
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',
    '/usr/share/fonts/truetype/arphic/ukai.ttc',
  ];
  for (const p of candidates) {
    try { if (p && fs.existsSync(p)) return p; } catch {}
  }
  const envPath = process.env.PDFKIT_CJK_FONT_PATH || '';
  try { if (envPath && fs.existsSync(envPath)) return envPath; } catch {}
  return null;
}

export async function markdownToPdf(markdown: string, opts: PdfOptions = {}): Promise<{ filePath: string; publicUrl: string }> {
  const outDir = opts.outDir || path.join('public', 'reports');
  ensureDir(outDir);
  const name = opts.filename || `report-${Date.now()}.pdf`;
  const abs = path.join(outDir, name);
  const html = buildStyledHtmlFromMarkdown(markdown, '分析報告');

  try {
    const r = resolvePuppeteer();
    if (!r) throw new Error('puppeteer not available');
    const browser = await r.lib.launch(r.launchOpts);
    const page = await browser.newPage();
    await page.emulateMediaType('print');
    await page.setContent(withBaseHref(html), { waitUntil: 'networkidle0' });
    try { await page.waitForFunction('window.__RENDER_DONE__ === true', { timeout: 5000 }); } catch {}
    await page.pdf({ path: abs, printBackground: true, preferCSSPageSize: true });
    await browser.close();
    const publicUrl1 = await maybeUploadToMinio(abs, name, opts.objectKey, opts.objectPrefix);
    return { filePath: abs, publicUrl: publicUrl1 };
  } catch (e1) {
    try {
      const req: any = eval('require');
      const PDFDocument = req('pdfkit');
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const stream = fs.createWriteStream(abs);
      doc.pipe(stream);
      try {
        const cjk = findCjkFontPath();
        if (cjk) doc.font(cjk);
      } catch {}
      doc.fontSize(12).text(String(markdown || ''), { align: 'left' });
      doc.end();
      await new Promise(r => stream.on('finish', r));
      const publicUrl2 = await maybeUploadToMinio(abs, name, opts.objectKey, opts.objectPrefix);
      return { filePath: abs, publicUrl: publicUrl2 };
    } catch (e2) {
      throw new Error('markdownToPdf failed: no puppeteer/pdfkit available');
    }
  }
}

export async function htmlToPdf(html: string, opts: PdfOptions = {}): Promise<{ filePath: string; publicUrl: string }> {
  const outDir = opts.outDir || path.join('public', 'reports');
  ensureDir(outDir);
  const name = opts.filename || `report-${Date.now()}.pdf`;
  const abs = path.join(outDir, name);
  try {
    const r = resolvePuppeteer();
    if (!r) throw new Error('puppeteer not available');
    const browser = await r.lib.launch(r.launchOpts);
    const page = await browser.newPage();
    await page.emulateMediaType('print');
    await page.setContent(withBaseHref(html), { waitUntil: 'networkidle0' });
    try { await page.waitForFunction('window.__RENDER_DONE__ === true', { timeout: 5000 }); } catch {}
    await page.pdf({ path: abs, printBackground: true, preferCSSPageSize: true });
    await browser.close();
    const publicUrl1 = await maybeUploadToMinio(abs, name, opts.objectKey, opts.objectPrefix);
    return { filePath: abs, publicUrl: publicUrl1 };
  } catch (e1) {
    try {
      const req: any = eval('require');
      const PDFDocument = req('pdfkit');
      const text = String(html||'').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const stream = fs.createWriteStream(abs);
      doc.pipe(stream);
      try {
        const cjk = findCjkFontPath();
        if (cjk) doc.font(cjk);
      } catch {}
      doc.fontSize(12).text(text || '');
      doc.end();
      await new Promise(r => stream.on('finish', r));
      const publicUrl2 = await maybeUploadToMinio(abs, name, opts.objectKey, opts.objectPrefix);
      return { filePath: abs, publicUrl: publicUrl2 };
    } catch (e2) {
      throw new Error('htmlToPdf failed: no puppeteer/pdfkit available');
    }
  }
} 