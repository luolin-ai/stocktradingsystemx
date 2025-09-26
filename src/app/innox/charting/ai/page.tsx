'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, VStack, useColorModeValue, Heading, Code, HStack, Button, Text, Spinner, Center } from '@chakra-ui/react';
import { useSearchParams } from 'next/navigation';
import './markdown.css';

export default function AIReviewPage() {
  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('secondaryGray.200', 'whiteAlpha.200');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  // 頂部預計算條件區塊用到的顏色，避免在條件渲染中調用 Hook
  const overlayBg = useColorModeValue('whiteAlpha.700','blackAlpha.500');
  const overlayText = useColorModeValue('gray.700','gray.300');

  const [symbol, setSymbol] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [markdown, setMarkdown] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [raw] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);

  // 动态加载 ReactMarkdown / remark-gfm
  const [MDComp, setMDComp] = useState<any>(null);
  const [gfm, setGfm] = useState<any>(null);
  useEffect(() => { (async () => { try { const [{ default: MD }, { default: gfmPlugin }] = await Promise.all([import('react-markdown'), import('remark-gfm')]); setMDComp(() => MD); setGfm(() => gfmPlugin); } catch { setMDComp(null); setGfm(null); } })(); }, []);

  const sp = useSearchParams();
  useEffect(() => { const s = sp.get('symbol') || '0700:HK'; const n = sp.get('name') || ''; setSymbol(s); setName(n); }, [sp]);

  function mdToHtml(md: string): string {
    const lines = String(md || '').split(/\r?\n/); const html: string[] = []; let inList = false;
    for (let raw of lines) { const line = raw.trimEnd(); if (!line) { if (inList) { html.push('</ul>'); inList=false; } html.push('<p></p>'); continue; }
      const m = line.match(/^(#{1,6})\s+(.*)$/); if (m) { const level = Math.min(6, m[1].length); html.push(`<h${level}>${m[2]}</h${level}>`); continue; }
      if (/^(-|\*)\s+/.test(line)) { if (!inList) { html.push('<ul>'); inList=true; } html.push(`<li>${line.replace(/^(-|\*)\s+/, '')}</li>`); continue; }
      if (/^>\s+/.test(line)) { html.push(`<blockquote>${line.replace(/^>\s+/, '')}</blockquote>`); continue; }
      if (/^\s*---+\s*$/.test(line)) { if (inList) { html.push('</ul>'); inList=false; } html.push('<hr/>'); continue; }
      html.push(`<p>${line}</p>`); }
    if (inList) html.push('</ul>'); return html.join('\n'); }

  const html = useMemo(() => mdToHtml(markdown), [markdown]);

  async function fetchReview(force = false, nm?: string) {
    setLoading(true); setError(null);
    try {
      const r = await fetch('/api/innox/charting/ai-review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: symbol.trim(), name: (nm ?? name).trim(), force }) });
      const j = await r.json();
      if (r.ok && j?.success) setMarkdown(String(j.markdown || ''));
      else setError(`${j?.error || 'request failed'}\n${typeof j?.detail==='string' ? j.detail : ''}`);
    } catch (e: any) { setError(e?.message || String(e)); }
    finally { setLoading(false); }
  }

  async function clearCache() {
    try {
      const r = await fetch('/api/admin/charting/ai/clear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: symbol.trim().toUpperCase(), lang: 'zh-Hant-HK' }) });
      await r.json();
    } catch {}
  }

  // 嘗試解析名稱後再請求
  useEffect(() => {
    let aborted = false;
    const load = async () => {
      if (!symbol) return;
      let nm = (name || '').trim();
      if (!nm) {
        try {
          const hkDot = symbol.replace(/:HK$/i, '.HK');
          const pInst = fetch(`/api/innox/charting/instrument?symbol=${encodeURIComponent(hkDot)}`, { cache: 'no-store' })
            .then(r=>r.json().catch(()=>null))
            .then(j=> String(j?.data?.name || ''));
          const pOv1 = fetch(`/api/innox/upstream/overview?symbol=${encodeURIComponent(symbol)}&modules=price,summaryProfile,assetProfile`, { cache: 'no-store' })
            .then(r=>r.json().catch(()=>null))
            .then(j=> String(j?.data?.company?.longName || j?.data?.price?.longName || ''));
          const pOv2 = fetch(`/api/innox/charting/overview?symbol=${encodeURIComponent(hkDot)}`, { cache: 'no-store' })
            .then(r=>r.json().catch(()=>null))
            .then(j=> String(j?.data?.company?.longName || j?.data?.price?.longName || ''));
          const res = await Promise.race([pInst, pOv1, pOv2]).catch(()=> '');
          if (!aborted && res && res.trim()) { setName(res.trim()); nm = res.trim(); }
        } catch {}
      }
      if (!aborted) await fetchReview(false, nm);
    };
    void load();
    return () => { aborted = true; };
  }, [symbol]);

  // 资源加载（highlight/mermaid/katex/datatable）
  function ensureScriptFrom(sources: string[], getGlobal: () => any): Promise<any> { return new Promise((resolve) => { const tryNext = (idx: number) => { try { const g = getGlobal(); if (g) return resolve(g); if (idx >= sources.length) return resolve(null); const src = sources[idx]; const key = `vendor:${src}`; const existed = document.querySelector(`script[data-vendor="${key}"]`) as HTMLScriptElement | null; if (existed) { existed.addEventListener('load', () => resolve(getGlobal())); existed.addEventListener('error', () => tryNext(idx + 1)); return; } const s = document.createElement('script'); s.src = src; s.async = true; s.defer = true; s.dataset.vendor = key; s.onload = () => resolve(getGlobal()); s.onerror = () => tryNext(idx + 1); document.body.appendChild(s); } catch { tryNext(idx + 1); } }; tryNext(0); }); }
  function ensureStyleFrom(sources: string[], id: string): Promise<void> { return new Promise((resolve) => { const tryNext = (idx: number) => { try { if (document.getElementById(id)) return resolve(); if (idx >= sources.length) return resolve(); const href = sources[idx]; const link = document.createElement('link'); link.id = id; link.rel = 'stylesheet'; link.href = href; link.onload = () => resolve(); link.onerror = () => { link.remove(); tryNext(idx + 1); }; document.head.appendChild(link); } catch { tryNext(idx + 1); } }; tryNext(0); }); }

  useEffect(() => {
    if (raw) return; const root = containerRef.current; if (!root) return;
    (async () => {
      await ensureStyleFrom(['/vendor/highlightjs/styles/github.min.css','https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css'],'hljs-style-light');
      await ensureStyleFrom(['/vendor/highlightjs/styles/github-dark.min.css','https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css'],'hljs-style-dark');
      const hljs = await ensureScriptFrom(['/vendor/highlightjs/highlight.min.js','https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js'],()=>(window as any).hljs);
      try { if (hljs?.highlightElement) root.querySelectorAll('pre code').forEach((el)=>hljs.highlightElement(el as HTMLElement)); } catch {}
      const mermaid = await ensureScriptFrom(['/vendor/mermaid/mermaid.min.js','https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.9.1/mermaid.min.js'],()=>(window as any).mermaid);
      try { if (mermaid?.initialize) { mermaid.initialize({ startOnLoad:false, theme: document.documentElement.getAttribute('data-theme')==='dark'?'dark':'default' }); const mds = root.querySelectorAll('pre code.language-mermaid'); mds.forEach((code)=>{ const c = document.createElement('div'); c.className='mermaid'; c.textContent=(code.textContent||'').trim(); const pre = code.closest('pre'); if (pre) pre.replaceWith(c); }); if ((root.querySelectorAll('.mermaid')||[]).length) mermaid.run?.(); } } catch {}
      await ensureStyleFrom(['/vendor/katex/katex.min.css','https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css'],'katex-style');
      const katex = await ensureScriptFrom(['/vendor/katex/katex.min.js','https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js'],()=>(window as any).katex);
      try { if (katex?.render) { const maths = root.querySelectorAll('pre code.language-math'); maths.forEach((code)=>{ const f=(code.textContent||'').trim(); const w=document.createElement('div'); katex.render(f,w,{throwOnError:false,displayMode:true}); const pre=code.closest('pre'); if(pre) pre.replaceWith(w); }); } } catch {}
      // DataTables disabled: render raw tables as-is without extra UI controls.
    })();
  }, [markdown, raw, MDComp, gfm]);

  return (
    <Box p={{ base: 2, md: 3 }}>
      <Box border="1px" borderColor={border} borderRadius="xl" bg={cardBg} p={{ base: 3, md: 4 }} mb={3}>
        <HStack justify="space-between" align="center" mb={2}>
          <HStack align="center" spacing={2}>
            <Box w="8px" h="18px" borderRadius="4px" bg={useColorModeValue('brand.500', 'brand.400')} />
            <Heading size="md" mb={0}>AI 評價分析</Heading>
          </HStack>
          <HStack spacing={2}>
            <Button size="sm" colorScheme="brand" onClick={async()=>{ setMarkdown(''); setError(null); setLoading(true); await clearCache(); await fetchReview(true); }} isDisabled={loading}>重新生成</Button>
          </HStack>
        </HStack>
        <Box className="dcf-hero" borderRadius="lg">
          <HStack h="48px" px={5} spacing={3}>
            <Text fontSize="xl" fontWeight="700" color="white">innoxAI</Text>
            <Box bg="whiteAlpha.300" color="white" fontSize="xs" px={3} py={1} borderRadius="full">AI 點評</Box>
          </HStack>
        </Box>
      </Box>

      <VStack align="stretch" spacing={3}>
        <Box position="relative" border="1px" borderColor={border} borderRadius="xl" bg={cardBg} p={3} color={textColor}>
          {loading && (
            <Box position="absolute" inset={0} bg={overlayBg} zIndex={2} display="flex" alignItems="center" justifyContent="center" borderRadius="xl">
              <VStack spacing={2}>
                <Spinner size="lg" color="brand.500" />
                <Text fontSize="sm" color={overlayText}>生成中...</Text>
              </VStack>
            </Box>
          )}
          {error ? <Code whiteSpace="pre-wrap" colorScheme="red">{error}</Code> : (
            MDComp ? (
              <Box className="md-review" ref={containerRef}>
                <MDComp remarkPlugins={gfm ? [gfm] : []}>{markdown || (loading ? '' : '（暫無內容）')}</MDComp>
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