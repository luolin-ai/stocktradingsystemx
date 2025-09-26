'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Card, Flex, Heading, Button, HStack, useColorModeValue } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import KLineChart, { CandlePoint, VolumePoint } from '../../../innox/copilot/components/KLineChart';
import { useSymbolFromQuery, toHKApiSymbol } from '../_hooks/useSymbol';

export default function ChartsPage() {
	const { t } = useTranslation();
	const symbol = useSymbolFromQuery('0700:HK');
	const [range, setRange] = useState<'3m'|'6m'|'1y'|'3y'|'5y'>('5y');
	const [candles, setCandles] = useState<CandlePoint[]>([]);
	const [volumes, setVolumes] = useState<VolumePoint[]>([]);
	const cardBg = useColorModeValue('white', 'navy.800');

	const tcVars = useMemo(() => ({}) as React.CSSProperties, []);

	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				const r = await fetch(`/api/innox/charting/bars?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}&range=${range}`);
				const j = await r.json();
				if (!j?.success || aborted) return;
				const series = j?.data?.data || j?.data?.series || [];
				const nextCandles: CandlePoint[] = series.map((p: any) => ({
					x: p.time || p.t || p.date || p.timestamp || p[0],
					y: [Number(p.open ?? p.o ?? p[1]), Number(p.high ?? p.h ?? p[2]), Number(p.low ?? p.l ?? p[3]), Number(p.close ?? p.c ?? p[4])],
				})).filter((d: CandlePoint) => d.y.every((v) => Number.isFinite(v)));
				const nextVolumes: VolumePoint[] = series.map((p: any) => ({ x: p.time || p.t || p.date || p.timestamp || p[0], y: Number(p.volume ?? p.v ?? p[5] ?? 0) })).filter((d: VolumePoint) => Number.isFinite(d.y));
				setCandles(nextCandles);
				setVolumes(nextVolumes);
			} catch {}
		})();
		return () => { aborted = true; };
	}, [symbol, range]);

	return (
		<Box>
			<Box bg={cardBg} p={{ base: 4, md: 6 }} mb="20px" borderRadius="md">
				<Flex justify="space-between" align="center" mb={4}>
					<Heading size="md">{t('innox/charting:charts.fundamental.title')}</Heading>
					<HStack spacing={2}>
						<Button size="sm" variant="outline" onClick={() => {}}>{t('innox/charting:charts.fundamental.reset')}</Button>
						<Button size="sm" colorScheme="brand">{t('innox/charting:charts.fundamental.fullscreen')}</Button>
					</HStack>
				</Flex>
				<Box w="full" h={{ base: '460px', md: '560px' }} bg={useColorModeValue('white', 'navy.900')} borderRadius="md" overflow="hidden" boxShadow="sm">
					<Box as="iframe" srcDoc={`<!DOCTYPE html><html><head><meta charset='utf-8'/></head><body style='margin:0'>
					<beats tcapipath='https://api.tradingcentral.com' tcappname='fundamental-insight' class='tc-light' style='width:100%;height:100%;border:none'></beats>
					</body></html>`} width="100%" height="100%" border={0} style={{ border: 'none' }} />
				</Box>
			</Box>

			<Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="md">
				<Flex justify="space-between" align="center" mb={3}>
					<Heading size="sm">{t('innox/charting:charts.kline.title')}</Heading>
					<HStack>
						{(['3m','6m','1y','3y','5y'] as const).map((r) => (
							<Button key={r} size="xs" variant={range===r?'solid':'ghost'} onClick={() => setRange(r)}>{t(`innox/charting:charts.kline.ranges.${r}`)}</Button>
						))}
					</HStack>
				</Flex>
				<KLineChart symbol={symbol} candles={candles} volumes={volumes} height={420} />
			</Box>
		</Box>
	);
} 