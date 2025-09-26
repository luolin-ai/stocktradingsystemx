"use client";

import React, { useEffect, useState } from 'react';
import { Box, Flex, HStack, VStack, Text, Badge, useColorModeValue, Avatar } from '@chakra-ui/react';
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

export default function CompanyStrip() {
	const sp = useSearchParams();
	const symbol = sp.get('symbol') || '0700:HK';
	const [name, setName] = useState<string>('');
	const [price, setPrice] = useState<number | null>(null);
	const [chg, setChg] = useState<number | null>(null);
	const [chgPct, setChgPct] = useState<number | null>(null);
	const [curr, setCurr] = useState<string>('');
	const bg = useColorModeValue('white', 'navy.800');
	const sub = useColorModeValue('gray.500', 'secondaryGray.500');

	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				const r = await fetch(`/api/innox/upstream/overview?symbol=${encodeURIComponent(symbol)}&modules=price,summaryProfile,assetProfile`);
				const j = await r.json().catch(() => null);
				if (aborted || !j?.success) return;
				const d = j.data || {};
				const priceObj = d.price || {};
				const company = d.company || {};
				const nm = company.longName || company.shortName || priceObj.longName || priceObj.shortName || '';
				setName(nm);
				const p = Number(priceObj?.regularMarketPrice?.raw ?? priceObj?.regularMarketPrice);
				setPrice(Number.isFinite(p) ? p : null);
				const dc = Number(priceObj?.regularMarketChange?.raw ?? priceObj?.regularMarketChange);
				setChg(Number.isFinite(dc) ? dc : null);
				const dp = Number(priceObj?.regularMarketChangePercent?.raw ?? priceObj?.regularMarketChangePercent);
				if (Number.isFinite(dp)) {
					const pct = Math.abs(dp) <= 1 ? dp * 100 : dp;
					setChgPct(pct);
				} else {
					setChgPct(null);
				}
				const cs = company.currencySymbol || priceObj.currencySymbol || company.currency || priceObj.currency || '';
				setCurr(String(cs));
			} catch {}
		})();
		return () => { aborted = true; };
	}, [symbol]);

	const color = chg == null ? sub : (chg >= 0 ? 'green.400' : 'red.400');
	const arrow = chg == null ? '' : (chg >= 0 ? '▲' : '▼');

	return (
		<Box bg={bg} borderRadius="md" p={3} mb={3}>
			<Flex justify="space-between" align="center">
				<HStack spacing={3}>
					<Avatar size="sm" name={name || symbol} />
					<VStack align="start" spacing={0}>
						<Text fontWeight="700">{name || '—'}</Text>
						<Text fontSize="xs" color={sub}>{symbol}</Text>
					</VStack>
					<HStack spacing={2}>
						<Badge colorScheme="blue">Realtime</Badge>
						<Badge>{/:HK$/.test(symbol) ? 'HK' : 'US'}</Badge>
					</HStack>
				</HStack>
				<VStack align="end" spacing={0}>
					<Text fontWeight="700">{price != null ? `${curr || ''}${price.toFixed(2)}` : '--'}</Text>
					<Text fontSize="xs" color={color}>{chg != null && chgPct != null ? `${arrow} ${chg.toFixed(2)} (${chgPct.toFixed(2)}%)` : ''}</Text>
				</VStack>
			</Flex>
		</Box>
	);
} 