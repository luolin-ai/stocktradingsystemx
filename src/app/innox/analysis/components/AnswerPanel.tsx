'use client';

import React from 'react';
import { VStack, HStack, Text, Box, Button, useColorModeValue, Badge, Link as ChakraLink, Divider } from '@chakra-ui/react';

async function loadScriptOnce(src: string): Promise<void> {
	const existed = Array.from(document.scripts).some(s => s.src === src);
	if (existed) return;
	await new Promise<void>((resolve, reject) => {
		const el = document.createElement('script');
		el.src = src; el.async = true; el.crossOrigin = 'anonymous';
		el.onload = () => resolve();
		el.onerror = () => reject(new Error(`failed to load ${src}`));
		document.head.appendChild(el);
	});
}

export default function AnswerPanel({ markdown, pdfUrl, docHtml, sources, embedded }: { markdown?: string; pdfUrl?: string | null; docHtml?: string | null; sources?: Array<{ title: string; url: string }>; embedded?: boolean; }) {
	// 支持传入的是 URL（后端已保存的独立 HTML）
	const docIsUrl = React.useMemo(()=> typeof docHtml === 'string' && /^https?:\/\//i.test(docHtml) || (typeof docHtml === 'string' && docHtml.startsWith('/')), [docHtml]);
	const border = useColorModeValue('gray.200', 'whiteAlpha.200');
	const cardBg = useColorModeValue('rgba(255,255,255,0.85)', 'rgba(17,28,68,0.7)');
	const backdrop = useColorModeValue('blur(6px)', 'blur(10px)');
	const toolbarBg = useColorModeValue('whiteAlpha.700', 'whiteAlpha.100');
	const gradientBg = useColorModeValue('linear-gradient(180deg,#F8FBFF 0%,#EDF2FF 100%)','linear-gradient(180deg,#0B1437 0%, #111C44 100%)');
	const emptyTextColor = useColorModeValue('gray.600','gray.300');
	const overlayBg = useColorModeValue('whiteAlpha.700','blackAlpha.400');
	const linkColor = useColorModeValue('blue.600','blue.300');
	const brandColor = useColorModeValue('brand.500','brand.400');
	const [viewMode, setViewMode] = React.useState<'styled'|'md'|'pdf'>('md');
	const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
	const [exporting, setExporting] = React.useState<boolean>(false);
	const [iframeHeight, setIframeHeight] = React.useState<number>(600);
	const viewerContainerRef = React.useRef<HTMLDivElement | null>(null);

	// 根据可用内容自动切换预览模式（优先 styled 其后 pdf，再 md）
	React.useEffect(() => {
		if (docHtml) {
			setViewMode('styled');
			return;
		}
		if (pdfUrl) {
			setViewMode('pdf');
			return;
		}
		if (markdown) {
			setViewMode('md');
		}
	}, [docHtml, pdfUrl, markdown]);

	// 计算视口内可用高度（让 iframe 内部滚动，能浏览到文末）
	const computeAvailableHeight = React.useCallback(() => {
		try {
			if (typeof window === 'undefined') return;
			const top = viewerContainerRef.current?.getBoundingClientRect().top || 0;
			const viewport = window.innerHeight || 900;
			const padding = 16; // 与底部保留的间距
			const minH = 400;
			const h = Math.max(minH, Math.floor(viewport - top - padding));
			setIframeHeight(h);
		} catch {}
	}, []);

	React.useEffect(() => {
		const onResize = () => setTimeout(computeAvailableHeight, 50);
		if (typeof window !== 'undefined') window.addEventListener('resize', onResize);
		setTimeout(computeAvailableHeight, 50);
		return () => { if (typeof window !== 'undefined') window.removeEventListener('resize', onResize); };
	}, [computeAvailableHeight]);

	function sanitizeIframeDoc(doc?: Document | null) {
		try {
			if (!doc) return;
			// 失焦并移除交互
			(doc.activeElement as any)?.blur?.();
			const inputs = Array.from(doc.querySelectorAll('input,textarea,select,button')) as HTMLElement[];
			inputs.forEach((el) => { try { (el as any).disabled = true; el.setAttribute('tabindex','-1'); el.blur(); } catch {} });
			const st = doc.createElement('style');
			st.textContent = 'input,textarea,select,button{outline:none !important} input:focus,textarea:focus{outline:none !important}';
			doc.head.appendChild(st);

			// 注入固定頂部橫幅樣式與元素（僅樣式，不影響內容生成）
			const styleId = 'innox-report-hero-style';
			if (!doc.getElementById(styleId)) {
				const css = doc.createElement('style'); css.id = styleId;
				css.textContent = `
				@font-face { font-family: 'DM Sans'; src: url('/fonts/dm-sans/DMSans-Regular.ttf') format('truetype'); font-weight: 400; font-style: normal; font-display: swap; }
				@font-face { font-family: 'DM Sans'; src: url('/fonts/dm-sans/DMSans-Bold.ttf') format('truetype'); font-weight: 700; font-style: normal; font-display: swap; }
				html,body{ background:#ffffff !important; margin:0 !important; padding:0; caret-color: transparent; outline:none !important; font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; }
				*:focus{ outline:none !important; }
				.innox-report-header{ padding:0 16px 12px; }
				.innox-report-hero{ background: linear-gradient(90deg,#2B195E 0%,#7A2FF6 55%,#7C3AED 100%); height:56px; border-radius:14px; display:flex; align-items:center; padding:0 20px; color:#fff; font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; margin:0; }
				.innox-report-hero .brand{ font-weight:700; font-size:20px; margin-right:10px; }
				.innox-report-hero .tag{ background: rgba(255,255,255,0.25); border-radius:999px; padding:4px 10px; font-size:12px; }
				`;
				doc.head.appendChild(css);
			}
			if (!doc.getElementById('innox-report-hero')) {
				const header = doc.createElement('div'); header.className = 'innox-report-header';
				const hero = doc.createElement('div'); hero.className = 'innox-report-hero'; hero.id = 'innox-report-hero';
				const brand = doc.createElement('span'); brand.className = 'brand'; brand.textContent = 'innoxAI';
				const tag = doc.createElement('span'); tag.className = 'tag'; tag.textContent = 'AI 分析報告';
				hero.appendChild(brand); hero.appendChild(tag); header.appendChild(hero);
				doc.body.insertBefore(header, doc.body.firstChild || null);
			}

			// 移除正文中可能存在的重複「innoxAI」標題/橫幅（僅處理文首的前幾個節點）
			try {
				const clean = (s: string) => s.replace(/\s+/g,' ').trim();
				const kids = Array.from(doc.body.children);
				for (let i = 0; i < Math.min(5, kids.length); i++) {
					const el = kids[i] as HTMLElement;
					if (!el || el.id === 'innox-report-hero' || el.closest('#innox-report-hero')) continue;
					const text = clean(el.innerText || el.textContent || '');
					const h = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect().height : 0;
					const h1 = el.querySelector('h1,h2');
					const h1Text = h1 ? clean(h1.textContent || '') : '';
					const isDup = /^innoxai(\s*ai.*(報告|點評|模型)?)?$/i.test(text) || /^innoxai/i.test(h1Text);
					if (isDup && h && h < 180) { el.remove(); break; }
				}
			} catch {}
		} catch {}
	}

	// 解决后端返回相对鏈接（如 /files/...）導致在本域 404 的問題
	const resolvedDocUrl = React.useMemo(() => {
		try {
			if (!docIsUrl) return '';
			const raw = String(docHtml || '');
			if (/^https?:\/\//i.test(raw)) return raw;
			if (typeof window !== 'undefined' && raw.startsWith('/files/')) {
				const { protocol, hostname } = window.location;
				const port = '9000';
				return `${protocol}//${hostname}:${port}${raw}`;
			}
			return raw;
		} catch { return String(docHtml || ''); }
	}, [docHtml, docIsUrl]);

	// 当目标为 http 或跨域时，iframe 改走同源代理，避免 Mixed Content/CORS
	const proxiedIframeUrl = React.useMemo(() => {
		try {
			if (!docIsUrl) return '';
			const raw = resolvedDocUrl;
			if (!raw) return '';
			if (typeof window === 'undefined') return raw;
			const u = new URL(raw, window.location.href);
			const needProxy = (window.location.protocol === 'https:' && u.protocol === 'http:') || (u.host !== window.location.host);
			return needProxy ? `/api/innox/reports/proxy?url=${encodeURIComponent(u.toString())}` : raw;
		} catch { return resolvedDocUrl; }
	}, [resolvedDocUrl, docIsUrl]);

	function extractTitleFromDocHtml(html?: string | null): string {
		try {
			if (!html) return '';
			const m = String(html).match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
			const raw = m ? m[1] : '';
			return String(raw).replace(/<[^>]+>/g,'').trim();
		} catch { return ''; }
	}
	function makeFileName(): string {
		const brand = 'innoxAI';
		const title = extractTitleFromDocHtml(docHtml) || '分析報告';
		const safe = `${brand}-${title}`.replace(/[^A-Za-z0-9_\-\u4e00-\u9fa5]+/g, '_');
		return `${safe}.pdf`;
	}

	async function handleDownloadBackendPdf() {
		try {
			if (!pdfUrl) return;
			const r = await fetch(pdfUrl, { credentials: 'include' as any } as any);
			const blob = await r.blob();
			if (!blob || blob.size === 0) {
				// 兜底：打开新标签以便查看真实错误
				window.open(pdfUrl, '_blank', 'noopener,noreferrer');
				return;
			}
			const a = document.createElement('a');
			const url = URL.createObjectURL(blob);
			a.href = url; a.download = makeFileName(); a.click();
			setTimeout(()=> URL.revokeObjectURL(url), 1000);
		} catch {
			if (pdfUrl) window.open(pdfUrl, '_blank', 'noopener,noreferrer');
		}
	}

	async function handleExportImage() {
		if (!iframeRef.current?.contentDocument) return;
		try {
			setExporting(true);
			let html2canvasFn: any;
			try {
				html2canvasFn = (await import('html2canvas')).default;
			} catch {
				await loadScriptOnce('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js');
				html2canvasFn = (window as any).html2canvas;
			}
			const target = iframeRef.current.contentDocument.body as HTMLElement;
			const canvas = await html2canvasFn(target, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
			const dataUrl = canvas.toDataURL('image/png');
			const a = document.createElement('a');
			a.href = dataUrl; a.download = `${makeFileName().replace(/\.pdf$/i,'.png')}`; a.click();
		} catch {} finally { setExporting(false); }
	}

	async function handleExportPdf() {
		if (!iframeRef.current?.contentDocument) return;
		try {
			setExporting(true);
			// 加载依赖（带 CDN 回退）
			let jsPDFCtor: any;
			try { jsPDFCtor = (await import('jspdf')).jsPDF; } catch {
				await loadScriptOnce('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
				jsPDFCtor = (window as any).jspdf?.jsPDF || (window as any).jsPDF;
			}
			let html2canvasFn: any;
			try { html2canvasFn = (await import('html2canvas')).default; } catch {
				await loadScriptOnce('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js');
				html2canvasFn = (window as any).html2canvas;
			}
			const doc = iframeRef.current.contentDocument;
			const target = doc.body as HTMLElement;
			// 渲染为高分辨率画布
			const canvas = await html2canvasFn(target, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
			const imgData = canvas.toDataURL('image/jpeg', 0.98);
			const pdf = new jsPDFCtor({ orientation: 'p', unit: 'mm', format: 'a4' });
			const pageWidth = pdf.internal.pageSize.getWidth();
			const pageHeight = pdf.internal.pageSize.getHeight();
			const imgWidth = pageWidth;
			const imgHeight = canvas.height * imgWidth / canvas.width;
			let heightLeft = imgHeight;
			let position = 0;
			pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
			heightLeft -= pageHeight;
			while (heightLeft > 0) {
				pdf.addPage();
				position = heightLeft - imgHeight; // 负值上移，裁切下一页
				pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
				heightLeft -= pageHeight;
			}
			pdf.save(makeFileName());
		} catch {} finally { setExporting(false); }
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

	const mdSrcDoc = React.useMemo(() => {
		if (!markdown) return '';
		const html = basicMdToHtml(markdown);
		return `<!DOCTYPE html><html><head><meta charset=\"utf-8\"/>
		<style>body{font-family:Arial,Helvetica,sans-serif;padding:24px;color:#1a202c;line-height:1.6}
		h1,h2,h3{color:#2d3748;margin:12px 0} ul{padding-left:20px} li{margin:6px 0}
		pre,code{background:#f7fafc;border-radius:4px;padding:2px 4px;} hr{border:none;border-top:1px solid #e2e8f0;margin:16px 0} a{color:#2b6cb0;text-decoration:none}
		@media print { .page-break { page-break-before: always; } }
		</style></head><body>${html}</body></html>`;
	}, [markdown]);

	// 为 Styled 预览注入 base，确保 /vendor/* 能从本地项目加载
	const styledSrcDoc = React.useMemo(() => {
		try {
			if (docIsUrl) return '';
			let html = String(docHtml || '');
			if (!html) return '';
			if (!/<base\s/i.test(html)) {
				const base = (typeof window !== 'undefined' ? `${window.location.origin}/` : '/');
				html = html.replace(/<head>/i, `<head><base href="${base}">`);
			}
			return html;
		} catch { return String(docHtml || ''); }
	}, [docHtml, docIsUrl]);

	if (!markdown && !pdfUrl && !docHtml) {
		return (
			<VStack align="stretch" spacing={0} border={embedded ? '0' : '1px'} borderColor={border} borderRadius={embedded ? undefined : 'xl'} bg={embedded ? 'transparent' : cardBg} boxShadow={embedded ? 'unset' : 'md'} sx={{ backdropFilter: embedded ? undefined : backdrop }}>
				<HStack justify="space-between" px={4} py={3} borderColor={border} bg={toolbarBg} borderTopRadius={embedded ? undefined : 'xl'}>
					<HStack spacing={3}>
						<Box w="6px" h="16px" bg={brandColor} borderRadius="full" />
						<Text fontWeight="bold">報告預覽</Text>
					</HStack>
					<Badge colorScheme="gray">等待輸入</Badge>
				</HStack>
				<Box p={6} color={emptyTextColor} bg={gradientBg} borderBottomRadius={embedded ? undefined : 'xl'}>
					<Text fontSize="sm">輸入你的金融問題後，這裡將展示生成的 Styled / Markdown / PDF 報告。</Text>
				</Box>
			</VStack>
		);
	}

	return (
		<VStack align="stretch" spacing={0} border={embedded ? '0' : '1px'} borderColor={border} borderRadius={embedded ? undefined : 'xl'} bg={embedded ? 'transparent' : cardBg} overflow="hidden" boxShadow={embedded ? 'unset' : 'lg'} sx={{ backdropFilter: embedded ? undefined : backdrop }}>
			<HStack px={4} py={2} borderColor={border} justify="space-between" bg={toolbarBg}>
				<HStack spacing={3}>
					<Box w="6px" h="16px" bg={brandColor} borderRadius="full" />
					<Text fontWeight="bold">報告預覽</Text>
				</HStack>
				<HStack>
					<Button size="xs" variant={viewMode==='styled'?'solid':'ghost'} onClick={()=>setViewMode('styled')} isDisabled={!docHtml}>Styled</Button>
					<Button size="xs" variant="outline" onClick={handleExportImage} isDisabled={!docHtml || exporting}>導出PNG</Button>
				</HStack>
			</HStack>
			<Box bg={gradientBg} ref={viewerContainerRef}>
				{viewMode==='styled' && docHtml ? (
					docIsUrl ? (
						<Box p={0} position="relative">
							<iframe
								ref={iframeRef}
								src={proxiedIframeUrl}
								onLoad={() => { computeAvailableHeight(); try { const d = iframeRef.current?.contentDocument || iframeRef.current?.contentWindow?.document; sanitizeIframeDoc(d!); } catch {} }}
								style={{ width: '100%', height: iframeHeight, minHeight: 400, border: 'none', display: 'block' }}
							/>
						</Box>
					) : (
						<Box p={0} position="relative">
							<iframe
								ref={iframeRef}
								srcDoc={styledSrcDoc}
								onLoad={() => { computeAvailableHeight(); try { const d = iframeRef.current?.contentDocument || iframeRef.current?.contentWindow?.document; sanitizeIframeDoc(d!); } catch {} }}
								style={{ width: '100%', height: iframeHeight, minHeight: 400, border: 'none', display: 'block' }}
							/>
						</Box>
					)
				) : (
					<Box p={12} textAlign="center">
						<Text color="gray.500">尚無內容（生成後將展示 Styled 預覽）</Text>
					</Box>
				)}
			</Box>
			{docIsUrl && (
				<Box px={4} py={2}>
					<a href={resolvedDocUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#3182ce', fontSize: '12px' }}>在新標籤打開完整報告</a>
				</Box>
			)}
			{Array.isArray(sources) && sources.length > 0 && (
				<>
					<Divider borderColor={border} />
					<Box p={3}>
						<Text fontWeight="bold" mb={2}>引用來源</Text>
						<VStack align="stretch" spacing={1}>
							{sources.slice(0, 12).map((s, i) => (
								<HStack key={`${i}_${s.url}`} spacing={2}>
									<Badge colorScheme="purple" variant="subtle">{i + 1}</Badge>
									<ChakraLink href={s.url} isExternal color={linkColor} fontSize="sm">{s.title || s.url}</ChakraLink>
								</HStack>
							))}
						</VStack>
					</Box>
				</>
			)}
		</VStack>
	);
} 