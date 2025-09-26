"use client";

import React, { useMemo } from 'react';
import { Box, Heading, SimpleGrid, Text, HStack, VStack, CircularProgress, CircularProgressLabel, useColorModeValue, Flex } from '@chakra-ui/react';
import Card from 'components/card/Card';

export interface QuantRatingProps {
	rawOverview?: any; // upstream raw (result[0])
	candles?: { x: number; y: [number, number, number, number] }[]; // for momentum
	// 新增：后端提供的分数
	overall?: number | null;
	factors?: {
		valuation?: number | null;
		growth?: number | null;
		quality?: number | null;
		momentum?: number | null;
		income?: number | null;
	};
}

function toScore(value: number | null, goodHigh: number, badLow: number): number | null {
	if (value == null || !Number.isFinite(value)) return null;
	if (goodHigh === badLow) return 50;
	const clamped = Math.max(Math.min(value, goodHigh), badLow);
	const ratio = (clamped - badLow) / (goodHigh - badLow);
	return Math.round(ratio * 100);
}

function invertScore(value: number | null, goodLow: number, badHigh: number): number | null {
	if (value == null || !Number.isFinite(value)) return null;
	if (badHigh === goodLow) return 50;
	const clamped = Math.max(Math.min(value, badHigh), goodLow);
	const ratio = 1 - (clamped - goodLow) / (badHigh - goodLow);
	return Math.round(ratio * 100);
}

export default function QuantRating(props: QuantRatingProps) {
	const muted = useColorModeValue('gray.500', 'secondaryGray.500');
	const ringTrack = useColorModeValue('gray.100', 'whiteAlpha.200');
	const brand = useColorModeValue('brand.500', 'brand.400');
	const ov = props.rawOverview?.result?.[0] || {};
	const fin = ov?.financialData || {};
	const stats = ov?.defaultKeyStatistics || {};
	const summary = ov?.summaryDetail || {};

	// 如果有服务端分数，直接使用
	const hasApi = props.overall != null || props.factors != null;
	const apiOverall = props.overall ?? null;
	const apiVal = props.factors?.valuation ?? null;
	const apiGro = props.factors?.growth ?? null;
	const apiQua = props.factors?.quality ?? null;
	const apiMom = props.factors?.momentum ?? null;
	const apiInc = props.factors?.income ?? null;

	// Sub-metrics（本地回退计算）
	const pe = Number(fin?.trailingPE?.raw ?? stats?.trailingPE?.raw ?? summary?.trailingPE?.raw ?? NaN);
	const pb = Number(stats?.priceToBook?.raw ?? NaN);
	const divYield = Number(summary?.dividendYield?.raw != null ? summary.dividendYield.raw * 100 : NaN);
	const roe = Number(fin?.returnOnEquity?.raw != null ? fin.returnOnEquity.raw * 100 : NaN);
	const grossMargin = Number(fin?.grossMargins?.raw != null ? fin.grossMargins.raw * 100 : NaN);
	const opMargin = Number(fin?.operatingMargins?.raw != null ? fin.operatingMargins.raw * 100 : NaN);
	const revGrowth = Number(fin?.revenueGrowth?.raw != null ? fin.revenueGrowth.raw * 100 : NaN);
	const epsGrowth = Number(fin?.earningsGrowth?.raw != null ? fin.earningsGrowth.raw * 100 : NaN);

	// Momentum: 6M change from candles
	const momentumPct = useMemo(() => {
		const candles = props.candles || [];
		if (candles.length < 10) return null;
		const sorted = [...candles].sort((a, b) => a.x - b.x);
		const last = sorted[sorted.length - 1];
		const sixMonthsSec = 180 * 24 * 3600;
		const baseIdx = sorted.findIndex((c) => c.x >= last.x - sixMonthsSec);
		const base = baseIdx >= 0 ? sorted[baseIdx] : sorted[0];
		const baseClose = base.y[3];
		const lastClose = last.y[3];
		if (!Number.isFinite(baseClose) || !Number.isFinite(lastClose) || baseClose <= 0) return null;
		return ((lastClose - baseClose) / baseClose) * 100;
	}, [props.candles]);

	// Sub-scores（本地回退）
	const valueScoreLocal = useMemo(() => {
		const peScore = invertScore(Number.isFinite(pe) ? pe : null, 8, 40);
		const pbScore = invertScore(Number.isFinite(pb) ? pb : null, 1, 8);
		const dyScore = toScore(Number.isFinite(divYield) ? divYield : null, 8, 0);
		const arr = [peScore, pbScore, dyScore].filter((x) => x != null) as number[];
		if (!arr.length) return null;
		return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
	}, [pe, pb, divYield]);

	const growthScoreLocal = useMemo(() => {
		const r = toScore(Number.isFinite(revGrowth) ? revGrowth : null, 40, -10);
		const e = toScore(Number.isFinite(epsGrowth) ? epsGrowth : null, 40, -10);
		const arr = [r, e].filter((x) => x != null) as number[];
		if (!arr.length) return null;
		return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
	}, [revGrowth, epsGrowth]);

	const qualityScoreLocal = useMemo(() => {
		const r = toScore(Number.isFinite(roe) ? roe : null, 25, 0);
		const g = toScore(Number.isFinite(grossMargin) ? grossMargin : null, 70, 10);
		const o = toScore(Number.isFinite(opMargin) ? opMargin : null, 40, 0);
		const arr = [r, g, o].filter((x) => x != null) as number[];
		if (!arr.length) return null;
		return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
	}, [roe, grossMargin, opMargin]);

	const momentumScoreLocal = useMemo(() => {
		return toScore(momentumPct, 60, -30);
	}, [momentumPct]);

	const incomeScoreLocal = useMemo(() => {
		return toScore(Number.isFinite(divYield) ? divYield : null, 8, 0);
	}, [divYield]);

	const overallLocal = useMemo(() => {
		const arr = [valueScoreLocal, growthScoreLocal, qualityScoreLocal, momentumScoreLocal, incomeScoreLocal].filter((x) => x != null) as number[];
		if (!arr.length) return null;
		return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
	}, [valueScoreLocal, growthScoreLocal, qualityScoreLocal, momentumScoreLocal, incomeScoreLocal]);

	// 展示分数：优先使用 API
	const valueScore = hasApi ? apiVal : valueScoreLocal;
	const growthScore = hasApi ? apiGro : growthScoreLocal;
	const qualityScore = hasApi ? apiQua : qualityScoreLocal;
	const momentumScore = hasApi ? apiMom : momentumScoreLocal;
	const incomeScore = hasApi ? apiInc : incomeScoreLocal;
	const overall = hasApi ? apiOverall : overallLocal;

	function RingMini(props: { label: string; score: number | null }) {
		return (
			<Card p={{ base: 3 }}>
				<VStack spacing={1}>
					<CircularProgress value={props.score ?? 0} color={brand} thickness="10px" size="64px" trackColor={ringTrack}>
						<CircularProgressLabel>{props.score ?? '--'}</CircularProgressLabel>
					</CircularProgress>
					<Text fontSize="xs" color={muted}>{props.label}</Text>
				</VStack>
			</Card>
		);
	}

	return (
		<Card p={{ base: 4, md: 6 }}>
			<Heading size="sm" mb={4}>量化綜合評分</Heading>
			<Flex gap={6} align="center" direction={{ base: 'column', md: 'row' }}>
				<VStack spacing={1} align="start">
					<CircularProgress value={overall ?? 0} size="140px" thickness="12px" color={brand} trackColor={ringTrack}>
						<CircularProgressLabel fontSize="2xl">{overall ?? '--'}</CircularProgressLabel>
					</CircularProgress>
					<Text fontSize="xs" color={muted}>0-100</Text>
				</VStack>
				<SimpleGrid columns={{ base: 2, md: 5 }} gap={4} flex={1} w="full">
					<RingMini label="Value" score={valueScore ?? null} />
					<RingMini label="Growth" score={growthScore ?? null} />
					<RingMini label="Quality" score={qualityScore ?? null} />
					<RingMini label="Momentum" score={momentumScore ?? null} />
					<RingMini label="Income" score={incomeScore ?? null} />
				</SimpleGrid>
			</Flex>
			<Text fontSize="xs" color={muted} mt={3}>此評分為基於公開財務與價格資料的簡化模型，僅作參考。</Text>
		</Card>
	);
} 