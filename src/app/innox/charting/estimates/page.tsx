'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Heading, SimpleGrid, Text, useColorModeValue, HStack, Select, Switch, FormControl, FormLabel, Button } from '@chakra-ui/react';
import { useSearchParams } from 'next/navigation';

function toHKApiSymbol(sym: string): string {
	const s = String(sym || '').toUpperCase().trim();
	const m1 = s.match(/^(\d{1,5}):HK$/);
	if (m1) return `${String(parseInt(m1[1], 10))}.HK`;
	const m2 = s.match(/^HK[\.|:](\d{1,5})$/);
	if (m2) return `${String(parseInt(m2[1], 10))}.HK`;
	const m3 = s.match(/^(0*\d{1,5})(?:\.HK)?$/);
	if (m3) return `${String(parseInt(m3[1], 10))}.HK`;
	return s.replace(':HK', '.HK');
}

export default function EstimatesPage() {
	const sp = useSearchParams();
	const [symbol, setSymbol] = useState<string>(sp.get('symbol') || '0700:HK');
	const [trend, setTrend] = useState<any[]>([]);
	const [period, setPeriod] = useState<'Annual'|'Quarterly'>('Annual');
	const [metric, setMetric] = useState<'Revenue'|'EPS'|'Price Targets'>('Revenue');
	const [showPct, setShowPct] = useState<boolean>(false);
	const [reverse, setReverse] = useState<boolean>(false);
	const textSecondary = useColorModeValue('gray.500', 'secondaryGray.500');
	const border = useColorModeValue('gray.200', 'whiteAlpha.200');
	const headBg = useColorModeValue('gray.50', 'whiteAlpha.100');

	useEffect(() => {
		setSymbol(sp.get('symbol') || '0700:HK');
	}, [sp]);

	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				const r = await fetch(`/api/innox/charting/analysis?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}`);
				const j = await r.json().catch(() => null);
				if (aborted) return;
				const t: any[] = Array.isArray(j?.data?.result?.[0]?.earningsTrend?.trend) ? j.data.result[0].earningsTrend.trend : [];
				setTrend(t);
			} catch {}
		})();
		return () => { aborted = true; };
	}, [symbol]);

	const header = ['期間', metric==='Price Targets'?'均值':'EPS/收入 均值', '收入均值', 'EPS增長', '收入增長'];

	const rows = useMemo(() => {
		const base = trend.filter((row: any) => (period === 'Annual' ? /y$/i.test(row?.period||'') : /q$/i.test(row?.period||'')));
		if (!showPct) return reverse ? [...base].reverse() : base;
		// 生成 %Chg 行（與原表行穿插）
		const pctRows = base
			.filter((r: any) => r)
			.map((r: any) => ({ ...r, isPct: true }));
		const merged: any[] = [];
		for (let i = 0; i < base.length; i++) {
			merged.push(base[i]);
			merged.push(pctRows[i]);
		}
		return reverse ? merged.reverse() : merged;
	}, [trend, period, showPct, reverse, metric]);

	return (
		<Box>
			<Heading size="sm" mb={3}>分析師預估</Heading>
			<HStack spacing={3} mb={3} flexWrap="wrap">
				<HStack>
					<Button size="sm" variant={period==='Annual'?'solid':'ghost'} onClick={() => setPeriod('Annual')}>Annual</Button>
					<Button size="sm" variant={period==='Quarterly'?'solid':'ghost'} onClick={() => setPeriod('Quarterly')}>Quarterly</Button>
				</HStack>
				<Select size="sm" value={metric} onChange={(e) => setMetric(e.target.value as any)} maxW="220px">
					<option value="Revenue">Revenue</option>
					<option value="EPS">EPS</option>
					<option value="Price Targets">Price Targets</option>
				</Select>
				<FormControl display="flex" alignItems="center" width="auto">
					<FormLabel htmlFor="pct" mb="0" fontSize="sm">顯示%變化</FormLabel>
					<Switch id="pct" isChecked={showPct} onChange={(e) => setShowPct(e.target.checked)} />
				</FormControl>
				<FormControl display="flex" alignItems="center" width="auto">
					<FormLabel htmlFor="rev" mb="0" fontSize="sm">反轉日期</FormLabel>
					<Switch id="rev" isChecked={reverse} onChange={(e) => setReverse(e.target.checked)} />
				</FormControl>
			</HStack>

			<Box borderWidth="1px" borderColor={border} borderRadius="md" overflow="hidden">
				<SimpleGrid columns={header.length} px={3} py={2} bg={headBg}>
					{header.map((h) => (<Text key={h} fontSize="xs" fontWeight="700">{h}</Text>))}
				</SimpleGrid>
				{rows.map((row: any, i: number) => (
					<SimpleGrid key={i} columns={header.length} px={3} py={2} borderTopWidth="1px" borderColor={border}>
						<Text fontSize="xs">{row?.period || '--'}{row?.isPct ? ' % Chg.' : ''}</Text>
						<Text fontSize="xs">{row?.earningsEstimate?.avg?.fmt || '--'}</Text>
						<Text fontSize="xs">{row?.revenueEstimate?.avg?.fmt || '--'}</Text>
						<Text fontSize="xs">{row?.earningsEstimate?.growth?.fmt || '--'}</Text>
						<Text fontSize="xs">{row?.revenueEstimate?.growth?.fmt || '--'}</Text>
					</SimpleGrid>
				))}
				{trend.length === 0 && <Text px={3} py={2} color={textSecondary}>暫無數據</Text>}
			</Box>
		</Box>
	);
} 