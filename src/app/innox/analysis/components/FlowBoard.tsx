import React from 'react';
import { VStack, HStack, Text, Badge, useColorModeValue, Box } from '@chakra-ui/react';

export type FlowEvent = { type: string; data?: any; timestamp?: number };

function eventTitle(type: string): string {
	const t = (type || '').toLowerCase();
	if (t === 'supervisor:decision') return 'Decision';
	if (t === 'handoff') return 'Router';
	if (t === 'planner:start') return 'Planner Start';
	if (t === 'planner:done') return 'Planner Done';
	if (t === 'research:start') return 'Research Start';
	if (t === 'research:done') return 'Research Done';
	if (t === 'crawler:start') return 'Crawler Start';
	if (t === 'crawler:done') return 'Crawler Done';
	if (t === 'analytics:done') return 'Analytics Done';
	if (t === 'risk:done') return 'Risk Done';
	if (t === 'valuation:start') return 'Valuation Start';
	if (t === 'valuation:done') return 'Valuation Done';
	if (t === 'company:start') return 'Company Research Start';
	if (t === 'company:done') return 'Company Research Done';
	if (t === 'data:done') return 'Data Ready';
	if (t === 'quant:done') return 'Quant Ready';
	if (t === 'merge:start') return 'Merge';
	if (t === 'writer:done') return 'Draft Ready';
	if (t === 'review:done') return 'Review Done';
	if (t === 'tool:start') return 'Tool Start';
	if (t === 'tool:end') return 'Tool Done';
	if (t === 'agent:action') return 'Agent Action';
	if (t === 'agent:message') return 'Agent Message';
	if (t === 'complete') return 'Complete';
	return type;
}

function eventColor(type: string): string {
	const t = (type || '').toLowerCase();
	if (t.startsWith('planner') || t.startsWith('supervisor') || t.startsWith('handoff')) return 'yellow';
	if (t.startsWith('research') || t.startsWith('crawler') || t.startsWith('data') || t.startsWith('quant') || t.startsWith('merge')) return 'blue';
	if (t.startsWith('analytics')) return 'purple';
	if (t.startsWith('risk')) return 'orange';
	if (t.startsWith('writer')) return 'green';
	if (t.startsWith('review')) return 'cyan';
	if (t.startsWith('tool')) return 'pink';
	if (t.startsWith('agent')) return 'teal';
	if (t === 'complete') return 'green';
	return 'gray';
}

function trunc(s: any, n = 120): string {
	try { const str = typeof s === 'string' ? s : JSON.stringify(s); return str.length > n ? (str.slice(0, n) + '…') : str; } catch { return ''; }
}

function buildSummary(e: FlowEvent): string {
	const t = (e.type || '').toLowerCase();
	const d: any = e.data?.data ?? e.data ?? {};
	if (t === 'supervisor:decision') {
		const n = d?.next; const ins = d?.instructions || '';
		return `Next: ${n || '-'}  ·  ${String(ins).slice(0, 120)}${ins && ins.length > 120 ? '…' : ''}`;
	}
	if (t === 'handoff') return `Router → ${d?.next || d?.handoffTo || '-'}`;
	if (t === 'data:done') {
		const flags: string[] = [];
		if (d?.hasOverview) flags.push('overview');
		if (d?.hasAnalysis) flags.push('analysis');
		if (d?.hasTimeseries) flags.push('timeseries');
		if (d?.hasPrices) flags.push('prices');
		if (d?.skipped) flags.push('skipped');
		return `Fetched: ${flags.join(', ')}`;
	}
	if (t === 'quant:done') return `Calculated: ${(d?.metrics || []).join(', ')}`;
	if (t === 'writer:done') return `Draft length=${d?.draftLength ?? '-'}`;
	if (t === 'tool:start') {
		const name = d?.name || d?.tool || '-';
		const q = d?.input?.q || d?.input?.query;
		return `Tool ▶ ${name}${q ? ` | q=${trunc(q, 80)}` : ''}`;
	}
	if (t === 'tool:end') {
		const name = d?.name || '-';
		let extra = '';
		try { const out = typeof d?.output === 'string' ? JSON.parse(d.output) : (d?.output || {}); const n = Array.isArray(out?.results) ? out.results.length : (Array.isArray(out?.items) ? out.items.length : undefined); extra = typeof n==='number' ? ` | results=${n}` : ''; } catch {}
		return `Tool ■ ${name} done${extra}`;
	}
	if (t === 'agent:action') return `Agent uses ${d?.tool || '-'}`;
	if (t === 'agent:message') return trunc(d?.content || d?.data?.content || '', 140);
	return '';
}

export default function FlowBoard({ events, title }: { events: FlowEvent[]; title?: string }) {
	const border = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');
	const lineColor = useColorModeValue('gray.200', 'whiteAlpha.200');
	const textSub = useColorModeValue('gray.600', 'gray.300');
	const bg = useColorModeValue('rgba(255,255,255,0.85)', 'rgba(17,28,68,0.7)');
	const toolbarBg = useColorModeValue('whiteAlpha.700','whiteAlpha.100');
	const backdrop = useColorModeValue('blur(6px)', 'blur(10px)');

	const rows = (events||[]).filter(e => {
		const t = (e.type||'').toLowerCase();
		return [
			'supervisor:decision','handoff','planner:start','planner:done','research:start','research:done','crawler:start','crawler:done','company:start','company:done','analytics:done','risk:done','valuation:start','valuation:done','data:done','quant:done','merge:start','writer:done','review:done','tool:start','tool:end','agent:action','agent:message','complete'
		].some(p=> t === p);
	}).slice(-120);

	return (
		<VStack align="stretch" spacing={2} border="1px" borderColor={border} borderRadius="xl" bg={bg} p={3} boxShadow="md" sx={{ backdropFilter: backdrop }}>
			<HStack justify="space-between" pb={1} bg={toolbarBg} px={2} py={2} borderRadius="md">
				<Text fontWeight="bold">{title || '多智能體協作流'}</Text>
				<Badge colorScheme="blue">{rows.length}</Badge>
			</HStack>
			<VStack align="stretch" spacing={0} maxH="560px" overflowY="auto" px={1}>
				{rows.map((e, i) => {
					const ts = e.timestamp ? new Date(e.timestamp).toLocaleTimeString() : '';
					const t = e.type || '';
					const title = eventTitle(t);
					const summary = buildSummary(e);
					const color = eventColor(t);
					const isLast = i === rows.length - 1;
					return (
						<HStack key={i} align="flex-start" spacing={3} py={3}>
							<Box w="70px" pt={1}>
								<Text fontSize="xs" color={textSub}>{ts}</Text>
							</Box>
							<Box position="relative" minW="14px">
								<Box position="absolute" left="6px" top={isLast ? '12px' : '0'} bottom="-8px" w="2px" bg={lineColor} />
								<Box position="relative" left="2px" top="6px" w="10px" h="10px" borderRadius="full" bg={`${color}.400`} border="2px solid" borderColor={bg} boxShadow={`0 0 0 3px var(--chakra-colors-${color}-200)`} />
							</Box>
							<VStack align="stretch" spacing={1} flex={1}>
								<HStack spacing={2}>
									<Text fontWeight="semibold">{title}</Text>
									<Badge colorScheme={color} variant="subtle">{t}</Badge>
								</HStack>
								{summary && <Text fontSize="sm" color={textSub}>{summary}</Text>}
							</VStack>
						</HStack>
					);
				})}
			</VStack>
		</VStack>
	);
} 