'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Heading, Text, useColorModeValue, Input } from '@chakra-ui/react';
import PillTabs from '../_components/PillTabs';
import { useSearchParams } from 'next/navigation';

interface FilingItem { id: string; type: 'annual'|'news'|'ownership'|'other'; title: string; date: string; }

export default function FilingsPage() {
	const spHook = useSearchParams();
	const [symbol, setSymbol] = useState<string>('0700:HK');
	const [cat, setCat] = useState<string>('all');
	const [q, setQ] = useState<string>('');
	const textSecondary = useColorModeValue('gray.500', 'secondaryGray.500');
	const border = useColorModeValue('gray.200', 'whiteAlpha.200');

	useEffect(() => {
		const s = spHook.get('symbol') || '0700:HK';
		setSymbol(s);
	}, [spHook]);

	const items: FilingItem[] = useMemo(() => ([
		{ id: '10q-2025q2', type: 'annual', title: '10-Q for Quarter Ended Jun 2025', date: '2025-07-29' },
		{ id: '8k-20250722', type: 'news', title: '8-K – Current report - Item 8.01', date: '2025-07-22' },
		{ id: 'form4-20250620', type: 'ownership', title: 'Form 4 – Statement of changes in beneficial ownership', date: '2025-06-20' },
		{ id: 'sd-20250602', type: 'other', title: 'Form SD – Specialized disclosure report', date: '2025-06-02' },
	]), []);

	const filtered = useMemo(() => {
		const byCat = cat === 'all' ? items : items.filter(i => i.type === (cat as any));
		if (!q) return byCat;
		const s = q.toLowerCase();
		return byCat.filter(i => i.title.toLowerCase().includes(s));
	}, [items, cat, q]);

	return (
		<Box>
			<Heading size="sm" mb={3}>申報/公告 - {symbol}</Heading>
			<PillTabs
				items={[{ key: 'all', label: 'All' }, { key: 'annual', label: 'Annual & Quarterly' }, { key: 'news', label: 'News' }, { key: 'ownership', label: 'Ownership' }, { key: 'other', label: 'Other' }]}
				activeKey={cat}
				onChangeAction={setCat}
			/>
			<Box mt={3} mb={2} maxW="360px">
				<Input size="sm" placeholder="搜索標題..." value={q} onChange={(e) => setQ(e.target.value)} />
			</Box>
			<Box borderWidth="1px" borderColor={border} borderRadius="md" p={{ base: 4, md: 6 }}>
				{filtered.map((it, i) => (
					<Box key={it.id} py={2} borderTopWidth={i? '1px':'0'} borderColor={border}>
						<Text fontSize="sm">{it.title}</Text>
						<Text fontSize="xs" color={textSecondary}>{it.date}</Text>
					</Box>
				))}
				{filtered.length === 0 && <Text color={textSecondary}>未找到匹配的申報</Text>}
			</Box>
		</Box>
	);
} 