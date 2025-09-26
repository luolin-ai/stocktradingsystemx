'use client';

import React, { useEffect, useState } from 'react';
import { Box, Heading, Text, useColorModeValue } from '@chakra-ui/react';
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

export default function AnalysisPage() {
	const spHook = useSearchParams();
	const [symbol, setSymbol] = useState<string>('0700:HK');
	const [ownership, setOwnership] = useState<any | null>(null);
	const [analysis, setAnalysis] = useState<any | null>(null);
	const textSecondary = useColorModeValue('gray.500', 'secondaryGray.500');
	const dropdownBorder = useColorModeValue('gray.200', 'whiteAlpha.200');

	useEffect(() => {
		const s = spHook.get('symbol') || '0700:HK';
		setSymbol(s);
	}, [spHook]);

	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				const [ownRes, anaRes] = await Promise.all([
					fetch(`/api/innox/charting/ownership?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}`),
					fetch(`/api/innox/charting/analysis?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}`),
				]);
			const [own, ana] = await Promise.all([ownRes.json().catch(() => null), anaRes.json().catch(() => null)]);
			if (aborted) return;
			setOwnership(own?.data || null);
			setAnalysis(ana?.data || null);
		} catch {}
		})();
		return () => { aborted = true; };
	}, [symbol]);

	return (
		<Box>
			<Heading size="sm" mb={3}>分析 - {symbol}</Heading>
			<Text color={textSecondary}>後續接入分析接口</Text>
		</Box>
	);
}

function Metric(props: { label: string; value: string }) {
	const textSecondary = useColorModeValue('gray.500', 'secondaryGray.500');
	return (
		<Box>
			<Text fontSize="xs" color={textSecondary}>{props.label}</Text>
			<Text fontWeight="700">{props.value}</Text>
		</Box>
	);
} 