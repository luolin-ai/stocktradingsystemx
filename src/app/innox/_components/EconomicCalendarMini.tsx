"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Flex, HStack, VStack, Text, Spinner, useColorModeValue, Heading, Image } from '@chakra-ui/react';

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
	icon?: string | null;
	status?: string | null;
}

function formatDate(d: Date) {
	const y = d.getFullYear();
	const m = `${d.getMonth() + 1}`.padStart(2, '0');
	const dd = `${d.getDate()}`.padStart(2, '0');
	return `${y}-${m}-${dd}`;
}

export default function EconomicCalendarMini({ size = 'mini' }: { size?: 'mini' | 'full' }) {
	const cardBg = useColorModeValue('white', 'navy.800');
	const border = useColorModeValue('secondaryGray.200', 'whiteAlpha.200');
	const brand = useColorModeValue('brand.500', 'brand.400');
	const [date, setDate] = useState<string>(formatDate(new Date()));
	const [items, setItems] = useState<CalendarItem[]>([]);
	const [loading, setLoading] = useState<boolean>(false);
	const [error, setError] = useState<string | null>(null);

	async function load(d: string) {
		setLoading(true); setError(null);
		try {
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
		} catch (e: any) { setError(e?.message || String(e)); }
		finally { setLoading(false); }
	}

	useEffect(() => { load(date); }, [date]);

	const limit = size === 'full' ? 12 : 8;
	const upcoming = useMemo(() => items.slice(0, limit), [items, limit]);

	return (
		<Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="xl" p={size==='full'?4:3}>
			<Flex justify="space-between" align="center" mb={size==='full'?3:2}>
				<HStack spacing={3} align="center">
					<Box w="6px" h={size==='full'? '18px':'12px'} bg={brand} borderRadius="full" />
					<Heading size={size==='full'?'md':'sm'}>財經日曆</Heading>
				</HStack>
			</Flex>
			{loading ? <Flex justify="center" py={4}><Spinner size="sm"/></Flex> : error ? <Text color="red.400" fontSize="sm">{error}</Text> : (
				<VStack align="stretch" spacing={size==='full'?3:2}>
					{upcoming.map((it, idx) => (
						<HStack key={(it.id ?? idx) as any} align="start" spacing={3}>
							{/* 國旗 */}
							{it.icon ? <Image src={it.icon} alt="" w="16px" h="12px" borderRadius="2px"/> : <Box w="16px" />}
							<VStack spacing={0} align="start" flex={1}>
								<Text noOfLines={2} fontSize={size==='full'?'md':'sm'}>{it.title}</Text>
							</VStack>
						</HStack>
					))}
					{!upcoming.length ? <Text fontSize="sm" color="gray.500">今日暫無</Text> : null}
				</VStack>
			)}
		</Box>
	);
} 