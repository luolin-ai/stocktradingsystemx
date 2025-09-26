"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Flex, HStack, VStack, Text, Button, Select, Badge, Spinner, useColorModeValue, Heading, Table, Thead, Tbody, Tr, Th, Td, Image } from '@chakra-ui/react';

interface CalendarItem {
	id?: string | number | null;
	date: string;
	time?: string | null;
	country?: string | null;
	importance?: number | null;
	title: string;
	previous?: string | number | null;
	consensus?: string | number | null;
	actual?: string | number | null;
	effect?: string | null;
	source?: string | null;
	icon?: string | null;
	status?: string | null; // 待定/…
	period?: string | null;
	unit?: string | null;
}

function formatDate(d: Date) {
	const y = d.getFullYear();
	const m = `${d.getMonth() + 1}`.padStart(2, '0');
	const dd = `${d.getDate()}`.padStart(2, '0');
	return `${y}-${m}-${dd}`;
}

export default function EconomicCalendar() {
	const cardBg = useColorModeValue('white', 'navy.800');
	const border = useColorModeValue('secondaryGray.200', 'whiteAlpha.200');
	const [date, setDate] = useState<string>(formatDate(new Date()));
	const [level, setLevel] = useState<string>('all');
	const [onlyImportant, setOnlyImportant] = useState<boolean>(false);
	const [onlyUnpub, setOnlyUnpub] = useState<boolean>(false);
	const [country, setCountry] = useState<string>('all');
	const [source, setSource] = useState<'event'|'data'|'merge'>('merge');
	const [sections, setSections] = useState<'single'|'group'>('group');
	const [loading, setLoading] = useState<boolean>(false);
	const [items, setItems] = useState<CalendarItem[]>([]);
	const [error, setError] = useState<string | null>(null);

	async function load(d: string) {
		setLoading(true); setError(null);
		try {
			if (source === 'merge') {
				const [a, b, h] = await Promise.all([
					fetch(`/api/innox/calendar?date=${encodeURIComponent(d)}&category=cj&type=data`, { cache: 'no-store' }).then(r=>r.json()),
					fetch(`/api/innox/calendar?date=${encodeURIComponent(d)}&category=cj&type=event`, { cache: 'no-store' }).then(r=>r.json()),
					fetch(`/api/innox/calendar?date=${encodeURIComponent(d)}&category=cj&type=holiday`, { cache: 'no-store' }).then(r=>r.json()),
				]);
				const la = Array.isArray(a?.items) ? a.items as CalendarItem[] : [];
				const lb = Array.isArray(b?.items) ? b.items as CalendarItem[] : [];
				const lh = Array.isArray(h?.items) ? h.items as CalendarItem[] : [];
				const all = [...la, ...lb, ...lh].sort((x,y)=>{
					const tx = (x.time && x.time !== '待定') ? x.time : '99:99';
					const ty = (y.time && y.time !== '待定') ? y.time : '99:99';
					return tx.localeCompare(ty);
				});
				setItems(all);
			} else {
				const r = await fetch(`/api/innox/calendar?date=${encodeURIComponent(d)}&category=cj&type=${source}`, { cache: 'no-store' });
				const j = await r.json();
				if (r.ok && j?.success) setItems(j.items as CalendarItem[]);
				else throw new Error(j?.error || 'load failed');
			}
		} catch (e: any) { setError(e?.message || String(e)); }
		finally { setLoading(false); }
	}

	useEffect(() => { load(date); }, [date, source]);

	const countries = useMemo(() => {
		const set = new Set<string>();
		items.forEach(i => { if (i.country) set.add(i.country); });
		return ['all', ...Array.from(set)];
	}, [items]);

	const filtered = useMemo(() => {
		let list = items;
		if (level !== 'all') list = list.filter(it => (it.importance ?? 0) >= Number(level));
		if (onlyImportant) list = list.filter(it => (it.importance ?? 0) >= 3);
		if (onlyUnpub) list = list.filter(it => !it.actual || String(it.actual).toLowerCase() === '未公布');
		if (country !== 'all') list = list.filter(it => it.country === country);
		return list;
	}, [items, level, onlyImportant, onlyUnpub, country]);

	function shiftDay(delta: number) {
		const d = new Date(date);
		d.setDate(d.getDate() + delta);
		setDate(formatDate(d));
	}

	return (
		<VStack align="stretch" spacing={3}>
			{/* 吸頂導航 */}
			<Box position="sticky" top="70px" zIndex={2} bg={useColorModeValue('gray.50', 'navy.900')} borderBottomWidth="1px" borderColor={border}>
			<Flex justify="space-between" align="center" px={2} py={2}>
				<Heading size="md">財經日曆（共 {filtered.length} 條）</Heading>
				<HStack spacing={3} wrap="wrap">
					<Button size="sm" onClick={() => shiftDay(-1)}>&lt; 前一日</Button>
					<Text fontSize="sm" mx={1}>{date}</Text>
					<Button size="sm" onClick={() => shiftDay(1)}>後一日 &gt;</Button>
					<Select size="sm" value={level} onChange={e => setLevel(e.target.value)} w="140px">
						<option value="all">所有重要性</option>
						<option value="1">重要性 ≥ 1</option>
						<option value="2">重要性 ≥ 2</option>
						<option value="3">重要性 ≥ 3</option>
					</Select>
					<Select size="sm" value={country} onChange={e => setCountry(e.target.value)} w="160px">
						{countries.map(c => <option key={c} value={c}>{c === 'all' ? '全部国家' : c}</option>)}
					</Select>
					<Select size="sm" value={source} onChange={e => setSource(e.target.value as any)} w="140px">
						<option value="merge">合併</option>
						<option value="data">數據</option>
						<option value="event">事件</option>
					</Select>
					<Button size="sm" variant={onlyImportant ? 'solid' : 'outline'} colorScheme="brand" onClick={() => setOnlyImportant(v => !v)}>只看重要</Button>
					<Button size="sm" variant={onlyUnpub ? 'solid' : 'outline'} colorScheme="brand" onClick={() => setOnlyUnpub(v => !v)}>未公布</Button>
					<Button size="sm" onClick={() => document.getElementById('ec-data')?.scrollIntoView({ behavior: 'smooth' })}>數據</Button>
					<Button size="sm" onClick={() => document.getElementById('ec-event')?.scrollIntoView({ behavior: 'smooth' })}>事件</Button>
					<Button size="sm" onClick={() => document.getElementById('ec-holiday')?.scrollIntoView({ behavior: 'smooth' })}>假期</Button>
				</HStack>
			</Flex>
			</Box>

			{loading ? (
				<Flex justify="center" py={6}><Spinner /></Flex>
			) : error ? (
				<Text color="red.400" fontSize="sm">{error}</Text>
			) : (
				<>
				{/* 數據分欄：數據/事件/假期 */}
				<Box id="ec-data" bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="xl" overflowX="auto">
					<Heading size="sm" px={4} pt={3} pb={1}>經濟數據</Heading>
					<Table size="sm" variant="striped">
						<Thead>
							<Tr>
								<Th textAlign="center" w="70px">時間</Th>
								<Th>國家/地區</Th>
								<Th textAlign="center" w="80px">重要性</Th>
								<Th>事件/數據</Th>
								<Th isNumeric w="90px">前值</Th>
								<Th isNumeric w="90px">預期</Th>
								<Th isNumeric w="120px">公布</Th>
							</Tr>
						</Thead>
						<Tbody>
							{filtered.map((it, idx) => (
								<Tr key={(it.id ?? idx) as any}>
									<Td textAlign="center" fontFamily="tabular-nums">{it.status === '待定' ? '待定' : (it.time || '')}</Td>
									<Td>
										<HStack spacing={2}>
											{it.icon ? <Image src={it.icon} alt="" w="18px" h="12px" borderRadius="2px"/> : null}
											<Text>{it.country || '-'}</Text>
										</HStack>
									</Td>
									<Td textAlign="center">
										{typeof it.importance === 'number' ? (
											<Badge colorScheme={it.importance >= 3 ? 'red' : it.importance >= 2 ? 'orange' : 'gray'}>★ {it.importance}</Badge>
										) : '-'}
									</Td>
									<Td>
										<VStack align="start" spacing={0}>
											<Text noOfLines={2}>{it.title}</Text>
											{(it.period || it.unit) ? <Text fontSize="xs" color="gray.500">{it.period || ''}{it.unit ? ` · ${it.unit}` : ''}</Text> : null}
										</VStack>
									</Td>
									<Td isNumeric>{it.previous ?? '-'}</Td>
									<Td isNumeric>{it.consensus ?? '-'}</Td>
									<Td isNumeric>{it.actual ?? (it.status === '待定' ? '—' : '未公布')}</Td>
								</Tr>
							))}
						</Tbody>
					</Table>
				</Box>

				<Box id="ec-event" bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="xl" overflowX="auto" mt={4}>
					<Heading size="sm" px={4} pt={3} pb={1}>事件</Heading>
					<Table size="sm" variant="striped">
						<Thead>
							<Tr>
								<Th textAlign="center" w="70px">時間</Th>
								<Th>國家/地區</Th>
								<Th textAlign="center" w="80px">重要性</Th>
								<Th>事件</Th>
							</Tr>
						</Thead>
						<Tbody>
							{filtered.filter(it => !it.previous && !it.consensus && !it.actual).map((it, idx) => (
								<Tr key={(it.id ?? `e-${idx}`) as any}>
									<Td textAlign="center" fontFamily="tabular-nums">{it.status === '待定' ? '待定' : (it.time || '')}</Td>
									<Td>
										<HStack spacing={2}>
											{it.icon ? <Image src={it.icon} alt="" w="18px" h="12px" borderRadius="2px"/> : null}
											<Text>{it.country || '-'}</Text>
										</HStack>
									</Td>
									<Td textAlign="center">{typeof it.importance === 'number' ? <Badge colorScheme={it.importance >= 3 ? 'red' : it.importance >= 2 ? 'orange' : 'gray'}>★ {it.importance}</Badge> : '-'}</Td>
									<Td><Text noOfLines={2}>{it.title}</Text></Td>
								</Tr>
							))}
						</Tbody>
					</Table>
				</Box>

				<Box id="ec-holiday" bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="xl" overflowX="auto" mt={4}>
					<Heading size="sm" px={4} pt={3} pb={1}>假期</Heading>
					<Table size="sm" variant="striped">
						<Thead>
							<Tr>
								<Th textAlign="center" w="120px">時間</Th>
								<Th textAlign="center" w="160px">市場</Th>
								<Th>節日/安排</Th>
							</Tr>
						</Thead>
						<Tbody>
							{filtered.filter(it => it.period && !it.actual && !it.consensus && !it.previous && /假|休|节|Holiday|holiday/i.test(it.title)).map((it, idx) => (
								<Tr key={(it.id ?? `h-${idx}`) as any}>
									<Td textAlign="center">{it.period || '-'}</Td>
									<Td textAlign="center">{it.country || '-'}</Td>
									<Td><Text noOfLines={2}>{it.title}</Text></Td>
								</Tr>
							))}
						</Tbody>
					</Table>
				</Box>
				</>
			)}
		</VStack>
	);
} 