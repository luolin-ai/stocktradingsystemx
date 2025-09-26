'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Heading, Text, useColorModeValue, SimpleGrid } from '@chakra-ui/react';

interface EventItem {
	id: string;
	type: 'transcript' | 'slides' | 'all';
	title: string;
	date: string;
	transcript?: string;
	slides?: string;
}

export default function InvestorRelationsPage() {
	const [symbol, setSymbol] = useState<string>('0700:HK');
	const [selectedId, setSelectedId] = useState<string>('');
	const border = useColorModeValue('gray.200', 'whiteAlpha.200');
	const textSecondary = useColorModeValue('gray.500', 'secondaryGray.500');
	const activeBg = useColorModeValue('gray.50', 'whiteAlpha.100');

	useEffect(() => {
		const sp = new URLSearchParams(window.location.search);
		setSymbol(sp.get('symbol') || '0700:HK');
	}, []);

	// Placeholder events; replace with API data later
	const events: EventItem[] = useMemo(() => ([
		{ id: 'agm2025', type: 'transcript', title: 'AGM 2025 Annual Meeting', date: '2025-06-25', transcript: 'AGM 2025 Transcript content...' },
		{ id: 'q1fy25', type: 'transcript', title: 'Q1 FY25 Earnings Call', date: '2025-05-12', transcript: 'Q1 FY25 Earnings Transcript...' },
		{ id: 'slides_q1fy25', type: 'slides', title: 'Q1 FY25 Investor Slides', date: '2025-05-12', slides: 'Slides URL or summary placeholder' },
		{ id: 'bankconf', type: 'transcript', title: 'Bank of America Tech Conference Fireside Chat', date: '2025-06-02', transcript: 'Conference discussion transcript...' },
	]), []);

	useEffect(() => {
		if (!selectedId && events.length) setSelectedId(events[0].id);
	}, [events, selectedId]);

	const selected = events.find(e => e.id === selectedId) || events[0];

	return (
		<Box>
			<Heading size="sm" mb={3}>投資者關係</Heading>
			<SimpleGrid columns={{ base: 1, lg: 3 }} gap={4} mt={4}>
				<Box borderWidth="1px" borderColor={border} borderRadius="md" p={3}>
					<Heading size="xs" mb={2}>事件列表</Heading>
					{events.map((it, i) => {
						const isActive = it.id === selectedId;
						return (
							<Box key={it.id} py={2} px={2} borderTopWidth={i? '1px':'0'} borderColor={border} bg={isActive ? activeBg : undefined} cursor="pointer" onClick={() => setSelectedId(it.id)} borderRadius="sm">
								<Text fontSize="sm" fontWeight={isActive ? 700 : 500}>{it.title}</Text>
								<Text fontSize="xs" color={textSecondary}>{it.date} · {it.type === 'slides' ? 'Slides' : 'Transcript'}</Text>
							</Box>
						);
					})}
					{events.length === 0 && <Text color={textSecondary}>暂无事件</Text>}
				</Box>

				<Box gridColumn={{ lg: 'span 2' }} borderWidth="1px" borderColor={border} borderRadius="md" p={4}>
					<Heading size="xs" mb={2}>{selected?.title || '—'}</Heading>
					{selected?.type === 'slides' ? (
						<Text color={textSecondary}>Slides：{selected?.slides || '暂无'}</Text>
					) : (
						<Text color={textSecondary} whiteSpace="pre-wrap">{selected?.transcript || '暂无逐字稿內容'}</Text>
					)}
				</Box>
			</SimpleGrid>
		</Box>
	);
} 