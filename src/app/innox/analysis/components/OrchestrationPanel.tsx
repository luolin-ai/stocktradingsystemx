'use client'

import React from 'react';
import { VStack, HStack, Box, Text, Badge, Collapse, IconButton, useColorModeValue, Heading, Code, Tooltip, Tag } from '@chakra-ui/react';
import { ChevronDownIcon, ChevronUpIcon } from '@chakra-ui/icons';

export type TimelineEvent = { type: string; data?: any; timestamp?: number };

function roleColor(role?: string): string {
	const r = String(role || '').toLowerCase();
	if (r === 'planner') return 'yellow';
	if (r === 'supervisor') return 'orange';
	if (r === 'research') return 'blue';
	if (r === 'software') return 'purple';
	if (r === 'workerreviewer' || r === 'worker_reviewer') return 'cyan';
	if (r === 'writer') return 'green';
	if (r === 'reviewer') return 'pink';
	return 'gray';
}

function statusMap(type: string): { label: string; color: string } {
	const t = (type || '').toLowerCase();
	if (t.startsWith('tool:')) return { label: 'Tool', color: 'purple' };
	if (t.startsWith('agent:')) return { label: 'Agent', color: 'blue' };
	if (t.startsWith('supervisor')) return { label: 'Planning', color: 'yellow' };
	if (t.startsWith('worker:software')) return { label: 'Taking Action', color: 'purple' };
	if (t.startsWith('worker:reviewer')) return { label: 'Reviewing', color: 'cyan' };
	if (t.startsWith('planner')) return { label: 'Planning', color: 'yellow' };
	if (t.startsWith('research')) return { label: 'Investigating', color: 'blue' };
	if (t.startsWith('data')) return { label: 'Investigating', color: 'blue' };
	if (t.startsWith('quant')) return { label: 'Investigating', color: 'blue' };
	if (t.startsWith('compare')) return { label: 'Investigating', color: 'blue' };
	if (t.startsWith('writer')) return { label: 'Synthesis', color: 'green' };
	if (t.startsWith('review')) return { label: 'Reviewing', color: 'cyan' };
	if (t.startsWith('decider')) return { label: 'Planning', color: 'yellow' };
	if (t === 'complete') return { label: 'Done', color: 'green' };
	return { label: 'Info', color: 'gray' };
}

function titleMap(type: string): string {
	const t = (type || '').toLowerCase();
	if (t === 'supervisor:decision') return 'Decision';
	if (t === 'worker:software') return 'Action';
	if (t === 'worker:reviewer') return 'Review';
	if (t.startsWith('tool:start')) return 'Tool Start';
	if (t.startsWith('tool:end')) return 'Tool End';
	if (t === 'agent:message') return 'Agent Message';
	if (t === 'agent:action') return 'Agent Action';
	if (t === 'planner:start') return 'Planner Start';
	if (t === 'planner:done') return 'Planner Done';
	if (t === 'research:start') return 'Research Start';
	if (t === 'research:done') return 'Research Done';
	if (t === 'data:start') return 'Data Start';
	if (t === 'data:done') return 'Data Done';
	if (t === 'quant:start') return 'Quant Start';
	if (t === 'quant:done') return 'Quant Done';
	if (t === 'compare:start') return 'Compare Start';
	if (t === 'compare:done') return 'Compare Done';
	if (t === 'compare:skip') return 'Compare Skip';
	if (t === 'compare:error') return 'Compare Error';
	if (t === 'writer:start') return 'Writer Start';
	if (t === 'writer:done') return 'Writer Done';
	if (t === 'review:start') return 'Review Start';
	if (t === 'review:done') return 'Review Done';
	if (t === 'decider:rework') return 'Rework';
	if (t === 'decider:finish') return 'Finish';
	if (t === 'complete') return 'Complete';
	return type;
}

function buildSummary(ev: TimelineEvent): string {
	const t = (ev.type || '').toLowerCase();
	const d: any = ev.data || {};
	if (t.startsWith('tool:start')) return `Tool ${d?.data?.name || d?.name || ''} ← ${d?.data?.input || d?.input ? 'start' : ''}`.trim();
	if (t.startsWith('tool:end')) return `Tool ${d?.data?.name || d?.name || ''} → ${String(d?.data?.output || d?.output || '').slice(0, 80)}${(d?.data?.output || d?.output || '')?.length > 80 ? '…' : ''}`.trim();
	if (t === 'agent:message') return String(d?.data?.content || d?.content || '').slice(0, 120);
	if (t === 'agent:action') return `Agent uses ${d?.data?.tool || d?.tool || ''}`;
	if (t === 'supervisor:decision') {
		const n = d?.data?.next || d?.next;
		const ins = d?.data?.instructions || d?.instructions || '';
		return `Next: ${n || ''}  ·  ${String(ins).slice(0, 120)}${ins && ins.length > 120 ? '…' : ''}`;
	}
	if (t === 'worker:software') return d?.error ? `Error: ${d.error}` : `Completed research using tools · outputLen=${d?.outputLen ?? '-'}`;
	if (t === 'worker:reviewer') return `Review suggestions · outputLen=${d?.outputLen ?? '-'}`;
	if (t === 'research:done') return `Research summary length=${d?.researchLength ?? '-'}`;
	if (t === 'data:done') {
		const flags: string[] = [];
		if (d?.hasOverview) flags.push('overview');
		if (d?.hasAnalysis) flags.push('analysis');
		if (d?.hasTimeseries) flags.push('timeseries');
		if (d?.hasPrices) flags.push('prices');
		return `Fetched: ${flags.join(', ')}`;
	}
	if (t === 'quant:done') return `Calculated metrics: ${(d?.metrics || []).join(', ')}`;
	if (t === 'compare:done') return `ETF compare computed for ${Array.isArray(d?.symbols)? d.symbols.join(', '): ''}`;
	if (t === 'compare:skip') return `Compare skipped · ${d?.reason || '-'}`;
	if (t === 'writer:done') return `Draft length=${d?.draftLength ?? '-'}`;
	if (t === 'decider:rework') return `Rework · reason=${d?.reason || '-'}`;
	if (t === 'decider:finish') return `Finalize · finalDraftLength=${d?.finalDraftLength ?? '-'}`;
	if (t === 'complete') return 'Pipeline complete';
	return '';
}

function Card({ title, status, role, timestamp, children, defaultOpen }: { title: string; status: { label: string; color: string }; role?: string; timestamp?: number; children?: React.ReactNode; defaultOpen?: boolean }) {
	const [open, setOpen] = React.useState(!!defaultOpen);
	const bg = useColorModeValue('white', 'navy.800');
	const border = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');
	const shadow = useColorModeValue('sm', 'sm');
	const timeStr = timestamp ? new Date(timestamp).toLocaleTimeString() : '';
	return (
		<Box border="1px" borderColor={border} borderRadius="md" bg={bg} boxShadow={shadow}>
			<HStack justify="space-between" px={3} py={2} borderBottom="1px" borderColor={border}>
				<HStack spacing={2}>
					<Badge colorScheme={status.color} variant="subtle">{status.label}</Badge>
					<Heading size="sm">{title}</Heading>
					{role && <Tag size="sm" colorScheme={roleColor(role)} variant="subtle">{role}</Tag>}
				</HStack>
				<HStack>
					{timeStr && <Text fontSize="xs" color="gray.500">{timeStr}</Text>}
					<IconButton aria-label="toggle" size="sm" variant="ghost" icon={open ? <ChevronUpIcon/> : <ChevronDownIcon/>} onClick={() => setOpen(v=>!v)} />
				</HStack>
			</HStack>
			<Collapse in={open} animateOpacity>
				<Box px={4} py={3}>{children}</Box>
			</Collapse>
		</Box>
	);
}

export default function OrchestrationPanel({ events, loading, title }: { events: TimelineEvent[]; loading?: boolean; title?: string }) {
	const textSub = useColorModeValue('gray.600', 'gray.300');
	const items = React.useMemo(() => (events || []).slice(-300), [events]);

	// 分阶段分组
	const groups = React.useMemo(() => {
		const g: Record<string, TimelineEvent[]> = { Planning: [], 'Taking Action': [], Investigating: [], Publishing: [] };
		for (const ev of items) {
			const t = (ev.type || '').toLowerCase();
			if (t.startsWith('planner') || t.startsWith('supervisor') || t.startsWith('decider')) g.Planning.push(ev);
			else if (t.startsWith('worker:software') || (t.startsWith('tool:') && (ev.data?.data?.role === 'software' || ev.data?.role === 'software'))) g['Taking Action'].push(ev);
			else if (t.startsWith('research') || t.startsWith('data') || t.startsWith('quant') || t.startsWith('compare')) g.Investigating.push(ev);
			else if (t.startsWith('writer') || t.startsWith('review')) g.Publishing.push(ev);
		}
		return g;
	}, [items]);

	const groupSummary = (label: string, list: TimelineEvent[]) => {
		if (!list.length) return `${label}: 暂無`;
		const lasts = list.slice(-3).map((ev) => buildSummary(ev)).filter(Boolean);
		return lasts.length ? lasts.join(' | ') : `${label}: ${list.length} events`;
	};

	return (
		<VStack align="stretch" spacing={3}>
			<Card title={title || 'Analysis'} status={{ label: loading ? 'Investigating' : 'Idle', color: loading ? 'blue' : 'gray' }} defaultOpen>
				<Text fontSize="sm" color={textSub}>分析協作過程記錄（含工具）</Text>
			</Card>

			{/* 分组视图 */}
			<Card title={'Planning'} status={{ label: 'Phase', color: 'yellow' }} defaultOpen>
				<VStack align="stretch" spacing={2}>
					<Text fontSize="sm">{groupSummary('Planning', groups.Planning)}</Text>
				</VStack>
			</Card>
			<Card title={'Taking Action'} status={{ label: 'Phase', color: 'purple' }} defaultOpen>
				<VStack align="stretch" spacing={2}>
					<Text fontSize="sm">{groupSummary('Taking Action', groups['Taking Action'])}</Text>
				</VStack>
			</Card>
			<Card title={'Investigating'} status={{ label: 'Phase', color: 'blue' }} defaultOpen>
				<VStack align="stretch" spacing={2}>
					<Text fontSize="sm">{groupSummary('Investigating', groups.Investigating)}</Text>
				</VStack>
			</Card>
			<Card title={'Publishing'} status={{ label: 'Phase', color: 'green' }} defaultOpen>
				<VStack align="stretch" spacing={2}>
					<Text fontSize="sm">{groupSummary('Publishing', groups.Publishing)}</Text>
				</VStack>
			</Card>

			{/* 原始事件列表（历史详情） */}
			<Card title={'詳細事件'} status={{ label: 'History', color: 'gray' }} defaultOpen={false}>
				<VStack align="stretch" spacing={3}>
					{items.map((ev, idx) => {
						const status = statusMap(ev.type);
						const evTitle = titleMap(ev.type);
						const summary = buildSummary(ev);
						const d: any = ev.data || {};
						const pretty = d?.data ?? d;
						const role = pretty?.role || d?.role || undefined;
						return (
							<Box key={idx}>
								<Card title={evTitle} status={status} role={role} timestamp={ev.timestamp} defaultOpen={false}>
									<VStack align="stretch" spacing={2}>
										{summary && <Text fontSize="sm">{summary}</Text>}
										{(pretty?.name || pretty?.tool) && (
											<Text fontSize="xs" color={textSub}>工具: <Code>{pretty?.name || pretty?.tool}</Code></Text>
										)}
										{pretty?.input && (
											<Text fontSize="xs" color={textSub}>入参: <Code whiteSpace="pre-wrap">{typeof pretty.input === 'string' ? pretty.input : JSON.stringify(pretty.input)}</Code></Text>
										)}
										{pretty?.output && (
											<Text fontSize="xs" color={textSub}>输出: <Code whiteSpace="pre-wrap">{typeof pretty.output === 'string' ? (pretty.output.length > 200 ? pretty.output.slice(0, 200) + '…' : pretty.output) : JSON.stringify(pretty.output)}</Code></Text>
										)}
										<Box>
											<pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{JSON.stringify(pretty, null, 2)}</pre>
										</Box>
									</VStack>
								</Card>
							</Box>
						);
					})}
				</VStack>
			</Card>
		</VStack>
	);
} 