"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, VStack, useColorModeValue, Heading, Code, HStack, Button, useToast, Spinner, Center, Text } from '@chakra-ui/react';
import { useSearchParams } from 'next/navigation';
import '../ai/markdown.css';
import './dcf.css';

export default function AIDCFPage() {
  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('secondaryGray.200', 'whiteAlpha.200');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const toast = useToast();

  const [symbol, setSymbol] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [markdown, setMarkdown] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [cached, setCached] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [MDComp, setMDComp] = useState<any>(null);
  const [gfm, setGfm] = useState<any>(null);
  useEffect(() => { (async () => { try { const [{ default: MD }, { default: gfmPlugin }] = await Promise.all([import('react-markdown'), import('remark-gfm')]); setMDComp(() => MD); setGfm(() => gfmPlugin); } catch { setMDComp(null); setGfm(null); } })(); }, []);

  const sp = useSearchParams();
  useEffect(() => { const s = sp.get('symbol') || '0700:HK'; const n = sp.get('name') || ''; setSymbol(s); setName(n); }, [sp]);

  // 切換標的立即清空舊內容，避免殘留圖表；同時中止進行中的請求
  useEffect(() => {
    try { if (abortRef.current) { abortRef.current.abort(); abortRef.current = null; } } catch {}
    setMarkdown(''); setError(null); setCached(false);
  }, [symbol, name]);

  function mdToHtml(md: string): string {
    const decodeEntities = (s: string) => {
      try {
        const map: Record<string,string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
        s = s.replace(/&(amp|lt|gt|quot|#39);/g, (m) => map[m] || m);
        // &#NNNN; 或 &#xHH; 轉為字符
        s = s.replace(/&#(x?[0-9a-fA-F]+);/g, (_, g1) => {
          try { const n = String(g1).toLowerCase().startsWith('x') ? parseInt(String(g1).slice(1), 16) : parseInt(String(g1), 10); return String.fromCodePoint(n); } catch { return _; }
        });
        return s;
      } catch { return s; }
    };
    const lines = String(md || '').split(/\r?\n/); const html: string[] = []; let inList = false;
    for (let raw of lines) { const line = decodeEntities(raw.trimEnd()); if (!line) { if (inList) { html.push('</ul>'); inList=false; } html.push('<p></p>'); continue; }
      const m = line.match(/^(#{1,6})\s+(.*)$/); if (m) { const level = Math.min(6, m[1].length); html.push(`<h${level}>${m[2]}</h${level}>`); continue; }
      if (/^(-|\*)\s+/.test(line)) { if (!inList) { html.push('<ul>'); inList=true; } html.push(`<li>${line.replace(/^(-|\*)\s+/, '')}</li>`); continue; }
      if (/^>\s+/.test(line)) { html.push(`<blockquote>${line.replace(/^>\s+/, '')}</blockquote>`); continue; }
      if (/^\s*---+\s*$/.test(line)) { if (inList) { html.push('</ul>'); inList=false; } html.push('<hr/>'); continue; }
      html.push(`<p>${line}</p>`); }
    if (inList) html.push('</ul>'); return html.join('\n'); }

  const html = useMemo(() => mdToHtml(markdown), [markdown]);

  async function loadFromDB(controller: AbortController): Promise<{ ok: boolean; md?: string; cached?: boolean; error?: string; status?: number; }> {
    const url = `/api/innox/charting/ai-dcf?symbol=${encodeURIComponent(symbol.trim())}&lang=${encodeURIComponent('zh-Hant-HK')}`;
    const r = await fetch(url, { method: 'GET', headers: { 'Accept': 'application/json' }, cache: 'no-store', signal: controller.signal });
    const ct = String(r.headers.get('content-type') || '').toLowerCase();
    let j: any = null;
    if (ct.includes('application/json')) { try { j = await r.json(); } catch { j = null; } }
    if (r.ok && j?.success && typeof j?.markdown === 'string') return { ok: true, md: j.markdown, cached: Boolean(j.cached) };
    return { ok: false, error: j?.error || (!r.ok ? `HTTP ${r.status}` : 'not_json'), status: r.status };
  }

  async function produceAndStore(controller: AbortController, force: boolean): Promise<{ ok: boolean; error?: string; status?: number; }> {
    const r = await fetch('/api/innox/charting/ai-dcf', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, cache: 'no-store', signal: controller.signal,
      body: JSON.stringify({ symbol: symbol.trim(), name: name.trim(), lang: 'zh-Hant-HK', force })
    });
    const ct = String(r.headers.get('content-type') || '').toLowerCase();
    let j: any = null; if (ct.includes('application/json')) { try { j = await r.json(); } catch { j = null; } }
    if (r.ok && j?.success) return { ok: true };
    return { ok: false, error: j?.error || (!r.ok ? `HTTP ${r.status}` : 'not_json'), status: r.status };
  }

  async function fetchDCF(force = false) {
    if (!symbol.trim()) { toast({ title: '缺少代碼', status: 'warning' }); return; }
    // 中止上一個請求
    try { if (abortRef.current) { abortRef.current.abort(); } } catch {}
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutMs = 120000; // 120s 超時
    const timer = setTimeout(() => { try { controller.abort(); } catch {} }, timeoutMs);

    setLoading(true); setError(null); setMarkdown(''); setCached(false);
    try {
      // force=true：跳過先讀庫，直接重算+輪詢
      if (force) {
        const produced = await produceAndStore(controller, true);
        if (!produced.ok) {
          const msg = produced.error || '生成失敗';
          setError(msg); toast({ title: '生成失敗', description: msg, status: 'error' }); return;
        }
        const started = Date.now();
        const wait = (ms:number)=> new Promise(res=> setTimeout(res, ms));
        while (Date.now() - started < 45000) { // 最長輪詢45s
          const got2 = await loadFromDB(controller);
          if (got2.ok && got2.md) { setMarkdown(got2.md); setCached(true); return; }
          await wait(1000);
        }
        setError('等待結果入庫超時'); toast({ title: '請求錯誤', description: '等待結果入庫超時', status: 'error' });
        return;
      }

      // 非 force：先嘗試從DB讀取
      const got = await loadFromDB(controller);
      if (got.ok && got.md) {
        setMarkdown(got.md); setCached(true); return;
      }
      // 未命中 -> 先生產（只存庫不回Markdown）
      const produced = await produceAndStore(controller, got.status === 404);
      if (!produced.ok) {
        const msg = produced.error || '生成失敗';
        setError(msg); toast({ title: '生成失敗', description: msg, status: 'error' }); return;
      }
      // 生產完成後輪詢DB直至可讀
      const started = Date.now();
      const wait = (ms:number)=> new Promise(res=> setTimeout(res, ms));
      while (Date.now() - started < 45000) { // 最長輪詢45s
        const got2 = await loadFromDB(controller);
        if (got2.ok && got2.md) { setMarkdown(got2.md); setCached(true); return; }
        await wait(1000);
      }
      setError('等待結果入庫超時'); toast({ title: '請求錯誤', description: '等待結果入庫超時', status: 'error' });
    } catch (e: any) {
      const msg = /AbortError|aborted|timeout/i.test(String(e?.name || e?.message || e)) ? '請求超時或已取消' : (e?.message || String(e));
      // 若為 force 重算且發生超時/取消，繼續輪詢讀庫，儘量展示最新入庫結果
      if (force && /超時|abort|timeout|取消/i.test(msg)) {
        try {
          const started = Date.now();
          const wait = (ms:number)=> new Promise(res=> setTimeout(res, ms));
          while (Date.now() - started < 60000) { // 再等待60s
            const got2 = await loadFromDB(controller);
            if (got2.ok && got2.md) { setMarkdown(got2.md); setCached(true); return; }
            await wait(1000);
          }
        } catch {}
      }
      setError(msg); toast({ title: '請求錯誤', description: msg, status: 'error' });
    } finally { clearTimeout(timer); setLoading(false); if (abortRef.current === controller) abortRef.current = null; }
  }

  function ensureScriptFrom(sources: string[], getGlobal: () => any): Promise<any> {
    return new Promise((resolve) => {
      const tryNext = (idx: number) => {
        try {
          const g = getGlobal(); if (g) return resolve(g);
          if (idx >= sources.length) return resolve(null);
          const src = sources[idx]; const key = `vendor:${src}`;
          const existed = document.querySelector(`script[data-vendor="${key}"]`) as HTMLScriptElement | null;
          if (existed) { existed.addEventListener('load', () => resolve(getGlobal())); existed.addEventListener('error', () => tryNext(idx + 1)); return; }
          const s = document.createElement('script'); s.src = src; s.async = true; s.defer = true; s.dataset.vendor = key; s.onload = () => resolve(getGlobal()); s.onerror = () => tryNext(idx + 1); document.body.appendChild(s);
        } catch { tryNext(idx + 1); }
      }; tryNext(0);
    });
  }
  function ensureStyleFrom(sources: string[], id: string): Promise<void> {
    return new Promise((resolve) => {
      const tryNext = (idx: number) => {
        try {
          if (document.getElementById(id)) return resolve();
          if (idx >= sources.length) return resolve();
          const href = sources[idx];
          const link = document.createElement('link'); link.id = id; link.rel = 'stylesheet'; link.href = href;
          link.onload = () => resolve(); link.onerror = () => { link.remove(); tryNext(idx + 1); };
          document.head.appendChild(link);
        } catch { tryNext(idx + 1); }
      }; tryNext(0);
    });
  }

  useEffect(() => {
    const root = containerRef.current; if (!root) return;
    // 移除先前插入的圖表容器，避免殘留
    try { Array.from(root.querySelectorAll('.dcf-chartbox')).forEach((n)=> n.remove()); } catch {}
    (async () => {
      await ensureStyleFrom(['/vendor/katex/katex.min.css','https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css'],'katex-style');
      const katex = await ensureScriptFrom(['/vendor/katex/katex.min.js','https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js'],()=>(window as any).katex);
      const renderAuto = await ensureScriptFrom(['/vendor/katex/contrib/auto-render.min.js','https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/contrib/auto-render.min.js'],()=>(window as any).renderMathInElement);
      try {
        if (katex && renderAuto) {
          // 预处理：将数学公式片段中的 & 转义，避免 KaTeX 报错
          try {
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            const texts: Text[] = [] as any;
            let node: any;
            while ((node = walker.nextNode())) texts.push(node);
            texts.forEach((t) => { if (t.nodeValue && /\\\(|\\\[|\$\$/.test(root.innerHTML)) { t.nodeValue = t.nodeValue.replace(/ & /g, ' \\\& '); } });
          } catch {}
          (window as any).renderMathInElement(root, {
            delimiters: [
              { left: '$$', right: '$$', display: true },
              { left: '\\(', right: '\\)', display: false },
              { left: '\\[', right: '\\]', display: true }
            ],
            throwOnError: false,
            strict: 'ignore'
          });
        }
      } catch {}

      const chartjs = await ensureScriptFrom(['https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js','/vendor/chart.umd.min.js'],()=> (window as any).Chart);
      if (chartjs) {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const colorA = isDark ? 'rgba(114,179,255,0.65)' : 'rgba(56,132,255,0.65)';
        const colorAB = isDark ? 'rgba(114,179,255,0.9)' : 'rgba(56,132,255,0.9)';
        const colorB = isDark ? 'rgba(255,159,179,0.5)' : 'rgba(255,119,146,0.45)';
        const colorBB = isDark ? 'rgba(255,159,179,0.9)' : 'rgba(255,119,146,0.9)';
        const pres = Array.from(root.querySelectorAll('pre code')) as HTMLElement[];
        const seen = new Set<string>();
        for (const code of pres) {
          const txt = (code.textContent || '').trim();
          if (!/(const\s+labels|const\s+rawYears|const\s+years)\s*=\s*\[/i.test(txt) || !/new\s+Chart\s*\(/.test(txt)) continue;
          const arrStr = (re: RegExp) => { const m = txt.match(re); return m ? m[1] : ''; };
          const parseLabels = (s: string) => s.split(',').map(v=>v.trim().replace(/^[\'\"]|[\'\"]$/g,'')).filter(Boolean);
          const parseNums = (s: string) => s.split(',').map(v=>Number(v.trim())).filter((x)=>Number.isFinite(x));
          const pick = (res: RegExp[]) => { for (const re of res) { const m = txt.match(re); if (m) return m[1]; } return ''; };
          const labelsSrc = pick([/const\s+labels\s*=\s*\([^\[]*\[([^\]]+)\]/i, /const\s+labels\s*=\s*\[([^\]]+)\]/i, /const\s+rawYears\s*=\s*\[([^\]]+)\]/i, /const\s+years\s*=\s*\[([^\]]+)\]/i]);
          const cfSrc = pick([/const\s+cashFlows\s*=\s*\[([^\]]+)\]/i, /const\s+cfRaw\s*=\s*\[([^\]]+)\]/i, /const\s+cf\s*=\s*\[([^\]]+)\]/i]);
          const cfpvSrc = pick([/const\s+cashFlowsPV\s*=\s*\[([^\]]+)\]/i, /const\s+pvRaw\s*=\s*\[([^\]]+)\]/i, /const\s+pv\s*=\s*\[([^\]]+)\]/i]);
          if (!labelsSrc || !cfSrc) continue;
          const labels = parseLabels(labelsSrc);
          const cashFlows = parseNums(cfSrc);
          const cashFlowsPV = cfpvSrc ? parseNums(cfpvSrc) : [];
          const sig = JSON.stringify({ labels, cashFlows, cashFlowsPV });
          if (seen.has(sig)) { const pre = code.closest('pre') as HTMLElement; if (pre) pre.style.display = 'none'; continue; }
          seen.add(sig);
          const pre = code.closest('pre') as HTMLElement;
          const wrapper = document.createElement('div'); wrapper.className = 'dcf-chartbox';
          const canvas = document.createElement('canvas'); canvas.style.width='100%'; canvas.style.maxWidth='860px'; canvas.height = 360;
          wrapper.appendChild(canvas);
          pre?.parentElement?.insertBefore(wrapper, pre);
          if (pre) pre.style.display = 'none';
          try {
            const ctx = canvas.getContext('2d');
            // @ts-ignore
            new (window as any).Chart(ctx, {
              type: 'bar',
              data: {
                labels,
                datasets: [
                  { label: '自由現金流 (M$)', data: cashFlows, backgroundColor: colorA, borderColor: colorAB, borderWidth: 1, borderRadius: 8 },
                  ...(cashFlowsPV.length ? [{ label: '貼現後現金流 (M$)', data: cashFlowsPV, backgroundColor: colorB, borderColor: colorBB, borderWidth: 1, borderRadius: 8 }] : [])
                ]
              },
              options: {
                plugins: { legend: { display: true }, tooltip: { mode: 'index', intersect: false } },
                responsive: true,
                scales: { x: { grid: { display: false } }, y: { beginAtZero: true } }
              }
            });
          } catch {}
        }
      }
    })();
  }, [markdown]);

  useEffect(() => { return () => { try { if (abortRef.current) abortRef.current.abort(); } catch {} }; }, []);

  useEffect(() => { if (symbol) fetchDCF(false); }, [symbol, name]);

  return (
    <Box p={{ base: 2, md: 3 }} className="dcf-container">
      <Box border="1px" borderColor={border} borderRadius="xl" bg={cardBg} p={{ base: 3, md: 4 }} mb={3}>
        <HStack justify="space-between" align="center" mb={2}>
          <HStack align="center" spacing={2}>
            <Box w="8px" h="18px" borderRadius="4px" bg={useColorModeValue('brand.500', 'brand.400')} />
            <Heading size="md" mb={0}>AI DCF 估值</Heading>
          </HStack>
          <Button size="sm" colorScheme="brand" onClick={()=> fetchDCF(true)} isLoading={loading}>重新生成</Button>
        </HStack>
        <Box className="dcf-hero" borderRadius="lg">
          <HStack h="48px" px={5} spacing={3}>
            <Text fontSize="xl" fontWeight="700" color="white">innoxAI</Text>
            <Box bg="whiteAlpha.300" color="white" fontSize="xs" px={3} py={1} borderRadius="full">AI DCF 模型</Box>
          </HStack>
        </Box>
      </Box>

      <VStack align="stretch" spacing={3}>
        <Box border="1px" borderColor={border} borderRadius="xl" bg={cardBg} p={3} color={textColor}>
          {loading ? (
            <Center minH="240px"><Spinner thickness="3px" speed="0.7s" color="brand.500" size="lg" /></Center>
          ) : error ? <Code whiteSpace="pre-wrap" colorScheme="red">{error}</Code> : (
            MDComp ? (
              <Box className="md-review" ref={containerRef}>
                <MDComp remarkPlugins={gfm ? [gfm] : []}>{markdown || '（暫無內容）'}</MDComp>
              </Box>
            ) : (
              <Box className="md-review" ref={containerRef} dangerouslySetInnerHTML={{ __html: html }} />
            )
          )}
        </Box>
      </VStack>
    </Box>
  );
} 