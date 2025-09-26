'use client'

import React from 'react';
import { VStack, HStack, Progress, Badge, Button, useColorModeValue, Text, Box, Code, IconButton, Flex } from '@chakra-ui/react';
import { ChevronDownIcon, ChevronUpIcon } from '@chakra-ui/icons';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';

	export default function ToolCanvas({
		startKey,
		symbol,
		prompt,
		interval,
		range,
		maxSupervisorTurns,
		maxSteps,
		onEventAction,
		onCompleteAction,
		noSupervisor,
		showToolbar = true,
	}: {
		startKey?: number | string;
		symbol?: string;
		prompt: string;
		interval?: string;
		range?: string;
		maxSupervisorTurns?: number;
		maxSteps?: number;
		onEventAction?: (e: { type: string; data?: any }) => void;
		onCompleteAction?: (res: { markdown?: string; pdfUrl?: string | null; docxUrl?: string | null; pptxUrl?: string | null; artifacts?: any; cardImageUrl?: string | null; cardHtmlUrl?: string | null; docHtml?: string | null; tokens?: { total?: number; prompt?: number; completion?: number } | null; crawler?: { urls?: number; success?: number; fail?: number } | null }) => void;
		noSupervisor?: boolean;
		showToolbar?: boolean;
	}) {
	const [progress, setProgress] = React.useState<number>(0);
	const [active, setActive] = React.useState<string>('Idle');
	const [svCount, setSvCount] = React.useState<number>(0);
	const [stepCount, setStepCount] = React.useState<number>(0);
	const [consoleLines, setConsoleLines] = React.useState<{ id: string; t: number; s: string }[]>([]);
	const [agentStream, setAgentStream] = React.useState<string>('');
	const [consoleOpen, setConsoleOpen] = React.useState<boolean>(true);
	const esRef = React.useRef<EventSource | null>(null);
	const border = useColorModeValue('secondaryGray.200', 'whiteAlpha.200');
	const seqRef = React.useRef<number>(0);
	const consoleBg = useColorModeValue('rgba(255,255,255,0.85)','rgba(17,28,68,0.7)');
	const logColor = useColorModeValue('gray.700','gray.200');
	const toolbarBg = useColorModeValue('whiteAlpha.700','whiteAlpha.100');
	const backdrop = useColorModeValue('blur(6px)', 'blur(10px)');
	const [tokens, setTokens] = React.useState<{ total: number; prompt: number; completion: number }>({ total: 0, prompt: 0, completion: 0 });
	const [crawler, setCrawler] = React.useState<{ urls?: number; success?: number; fail?: number } | null>(null);
	const router = useRouter();
	const { t } = useTranslation();

	const [blink, setBlink] = React.useState<boolean>(true);
	React.useEffect(() => {
		const id = setInterval(() => setBlink((v) => !v), 600);
		return () => clearInterval(id);
	}, []);

	const close = React.useCallback(() => {
		if (esRef.current) {
			esRef.current.close();
			esRef.current = null;
		}
	}, []);

	const addLog = React.useCallback((s: string) => {
		setConsoleLines((prev) => {
			const now = Date.now();
			const id = `${now}_${seqRef.current++}`;
			const next = [...prev, { id, t: now, s }];
			return next.slice(-100);
		});
	}, []);

	const flushAgent = React.useCallback(() => {
		setAgentStream((cur) => {
			if (!cur) return '';
			addLog(cur);
			return '';
		});
	}, [addLog]);

	const update = React.useCallback((type: string) => {
		setActive(type);
		const order = [
			'start', 'planner', 'supervisor:decision', 'research', 'crawler', 'data', 'quant', 'analytics', 'risk', 'merge', 'writer', 'review', 'complete'
		];
		const idx = Math.max(0, order.findIndex((k)=> type.toLowerCase().startsWith(k)));
		setProgress(Math.min(100, Math.round(((idx + 1) / order.length) * 100)));
	}, []);

	const subscribe = React.useCallback(() => {
		close();
		const p = new URLSearchParams({ prompt, interval: String(interval || '1d'), range: String(range || '1y') });
		if (symbol) p.set('symbol', symbol);
		if (typeof maxSupervisorTurns === 'number') p.set('maxSupervisorTurns', String(maxSupervisorTurns));
		if (typeof maxSteps === 'number') p.set('maxSteps', String(maxSteps));
		if (noSupervisor) p.set('noSupervisor', '1');
		p.set('minimal','1');
		const url = `/api/innox/analysis/report/sse?${p.toString()}`;
		const es = new EventSource(url);
		esRef.current = es;

		const forward = (type: string) => (ev: MessageEvent) => {
			try {
				const data = ev?.data ? JSON.parse(ev.data) : {};
				update(type);
				const pretty: any = data?.data ?? data;
				if (type === 'supervisor:decision') {
					if (typeof (pretty?.svCount ?? pretty?.data?.svCount) === 'number') setSvCount(Number(pretty?.svCount ?? pretty?.data?.svCount));
					if (typeof (pretty?.step ?? pretty?.data?.step) === 'number') setStepCount(Number(pretty?.step ?? pretty?.data?.step));
					flushAgent();
					addLog(`Supervisor → Next: ${pretty?.next || pretty?.data?.next || '-'} | sv=${pretty?.svCount ?? '-'} step=${pretty?.step ?? '-'}`);
				} else if (type === 'tool:start') {
					flushAgent();
					const input = pretty?.input || {};
					const q = input.q || input.query || '';
					addLog(`Tool ▶ ${pretty?.name || '-'}${q ? ` | q=${String(q).slice(0,120)}`: ''}`);
				} else if (type === 'tool:end') {
					let extra = '';
					try {
						const out = typeof pretty?.output === 'string' ? JSON.parse(pretty.output) : (pretty?.output || {});
						const engine = out?.engine || '';
						const n = Array.isArray(out?.results) ? out.results.length : (Array.isArray(out?.items) ? out.items.length : undefined);
						extra = ` | ${engine || 'ok'}${typeof n==='number' ? ` results=${n}`: ''}`;
					} catch {}
					addLog(`Tool ■ ${pretty?.name || '-'} done${extra}`);
				} else if (type === 'agent:action') {
					flushAgent();
					addLog(`Agent uses ${pretty?.tool || '-' } ...`);
				} else if (type === 'agent:message' || /:message$/i.test(type)) {
					setAgentStream((cur) => (cur + String(pretty?.content || pretty?.data?.content || '')));
				} else if (type === 'token:usage') {
					const t = pretty?.data ?? pretty;
					const total = Number(t?.total || 0), prompt = Number(t?.prompt || 0), completion = Number(t?.completion || 0);
					setTokens({ total, prompt, completion });
				} else if (type === 'log') {
					if (pretty?.message) addLog(String(pretty?.message));
				} else if (type === 'progress') {
					const pct = Number((pretty?.percent ?? pretty?.data?.percent) || 0);
					if (isFinite(pct)) setProgress(Math.min(100, Math.max(0, Math.round(pct))));
					if (pct >= 100) {
						flushAgent();
						addLog('progress: 100%');
					}
				} else if (type === 'result') {
					try {
						const cites = Array.isArray(pretty?.citations) ? pretty.citations.length : 0;
						addLog(`result: markdown=${pretty?.markdownLen||0} html=${pretty?.htmlLen||0} cites=${cites}`);
					} catch {}
				} else if (/^\w+:done$/.test(type) || type === 'data:done' || type === 'quant:done' || type === 'writer:done') {
					flushAgent();
					addLog(`${type} ✓`);
				}
				onEventAction?.({ type, data });
			} catch {}
		};

		['start','planner','research','data','quant','writer','review','decider','supervisor:decision','handoff','worker:software','worker:reviewer','tool:start','tool:end','agent:action','agent:message','token:usage','log','progress','result'].forEach((t)=>{
			es.addEventListener(t, forward(t));
		});

		[
			'research:start','research:log','research:done','research:error',
			'crawler:start','crawler:done',
			'data:start','data:log','data:done',
			'quant:start','quant:log','quant:done',
			'analytics:done','risk:done','merge:start',
			'writer:start','writer:log','writer:done',
			'review:start','review:log','review:done',
			'publishing:plan','publishing:item:start','publishing:item:done','publishing:done',
			'handoff','decider:rework','decider:finish'
		].forEach((t)=>{ es.addEventListener(t, forward(t)); });

		// 監聽各角色的 message 事件，顯示協商對話片段
		['planner','supervisor','structured','crawler','analytics','risk','writer','reviewer','repair','charts','publisher'].forEach((role)=>{
			es.addEventListener(`${role}:message`, forward(`${role}:message`));
		});

		es.addEventListener('complete', (ev: MessageEvent) => {
			try {
				const data = ev?.data ? JSON.parse(ev.data) : {};
				update('complete');
				flushAgent();
				addLog('Complete ✓');
				if (data?.docHtmlUrl) addLog(`Report URL: ${data.docHtmlUrl}`);
				if (data?.tokens) setTokens({ total: Number(data.tokens.total||0), prompt: Number(data.tokens.prompt||0), completion: Number(data.tokens.completion||0) });
				if (data?.crawler) setCrawler({ urls: Number(data.crawler.urls||0), success: Number(data.crawler.success||0), fail: Number(data.crawler.fail||0) });
				onEventAction?.({ type: 'complete', data });
				onCompleteAction?.({ docHtml: String(data?.docHtmlUrl || '') });
				} catch {}
			close();
		});

		es.addEventListener('result', (ev: MessageEvent) => {
			try {
				const data = ev?.data ? JSON.parse(ev.data) : {};
				// 若服務端已生成 styled HTML，優先立即展示
				const htmlUrl = String(data?.docHtmlUrl || '');
				if (htmlUrl) {
					addLog(`Preview URL: ${htmlUrl}`);
					onCompleteAction?.({ docHtml: htmlUrl });
				}
				onEventAction?.({ type: 'result', data });
			} catch {}
		});

		es.addEventListener('error', (ev: MessageEvent) => {
			try {
				const data = ev?.data ? JSON.parse(ev.data) : {};
				flushAgent();
				addLog(`Error: ${String(data?.message || '')}`);
				if (String(data?.message || '').toLowerCase().includes('unauthorized')) {
					router.push('/401');
				}
				onEventAction?.({ type: 'error', data });
				} catch {}
			close();
		});

		return () => close();
	}, [symbol, prompt, interval, range, maxSupervisorTurns, maxSteps, noSupervisor, onEventAction, onCompleteAction, update, close, addLog, flushAgent, router]);

	React.useEffect(() => {
		if (!startKey) return;
		if (!prompt) return;
		return subscribe();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [startKey]);

	return (
		<VStack align="stretch" spacing={2}>
			{showToolbar && (
				<Box border="1px" borderColor={border} borderRadius="xl" bg={toolbarBg} p={3} sx={{ backdropFilter: backdrop }}>
					<Flex justify="space-between" align="center" mb={2}>
						<Text fontSize="sm" fontWeight="700" color={useColorModeValue('secondaryGray.900','white')}>
							{t('innox/analysis:console.title', { defaultValue: '多智能體控制台' })}
						</Text>
						<HStack spacing={2}>
							<Badge colorScheme="purple" variant="subtle">{t('innox/analysis:tokens.total', { defaultValue: 'TOKENS' })} {tokens.total}</Badge>
							<Badge colorScheme="purple" variant="outline">{t('innox/analysis:tokens.promptAbbr', { defaultValue: 'P' })} {tokens.prompt}</Badge>
							<Badge colorScheme="purple" variant="outline">{t('innox/analysis:tokens.completionAbbr', { defaultValue: 'C' })} {tokens.completion}</Badge>
							<IconButton aria-label={t('common:toggle', { defaultValue: '切換' }) as string} size="xs" variant="ghost" icon={consoleOpen ? <ChevronUpIcon/> : <ChevronDownIcon/>} onClick={()=>setConsoleOpen(v=>!v)} />
						</HStack>
					</Flex>
					<Progress size="sm" value={progress} borderRadius="full" />
				</Box>
			)}
			{consoleOpen && (
				<Box border="1px" borderColor={border} borderRadius="xl" p={3} maxH="220px" overflowY="auto" fontFamily="mono" fontSize="11px" bg={consoleBg} boxShadow="md" sx={{ backdropFilter: backdrop }}>
				{agentStream && (
					<Box mb={2}>
						<Code whiteSpace="pre-wrap">
							{agentStream}
							<span style={{ opacity: blink ? 1 : 0 }}>|</span>
						</Code>
					</Box>
				)}
				{consoleLines.map((l) => (
						<Text key={l.id} whiteSpace="pre-wrap" color={logColor}>{new Date(l.t).toLocaleTimeString()} — {l.s}</Text>
					))}
				</Box>
			)}
			<HStack justify="flex-end" spacing={0}>
				<IconButton aria-label={t('common:stop', { defaultValue: '停止' }) as string} size="xs" variant="ghost" onClick={close} isDisabled={!esRef.current} icon={<ChevronDownIcon />} />
			</HStack>
		</VStack>
	);
} 