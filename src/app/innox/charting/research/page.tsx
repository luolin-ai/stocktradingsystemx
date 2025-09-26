'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Grid, GridItem, Heading, HStack, SimpleGrid, Spinner, Text, Tabs, TabList, Tab, useColorModeValue, Progress, useDisclosure, TabPanels, TabPanel, VStack, Link as ChakraLink } from '@chakra-ui/react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import KLineChart, { CandlePoint, VolumePoint } from '../../copilot/components/KLineChart';
import { useSymbolFromQuery, toHKApiSymbol } from '../_hooks/useSymbol';
import { useTranslation } from 'react-i18next';

// =============== 工具函数 ===============
function formatNumber(n?: number | null, decimals = 2): string {
	if (!Number.isFinite(Number(n))) return '--';
	return Number(n).toFixed(decimals);
}
function formatAbbr(n?: number | null): string {
	if (!Number.isFinite(Number(n))) return '--';
	const v = Number(n);
	if (Math.abs(v) >= 1e12) return (v / 1e12).toFixed(2) + 'T';
	if (Math.abs(v) >= 1e9) return (v / 1e9).toFixed(2) + 'B';
	if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(2) + 'M';
	if (Math.abs(v) >= 1e3) return (v / 1e3).toFixed(2) + 'K';
	return v.toFixed(2);
}
function formatPct(n?: number | null, decimals = 2): string {
	if (!Number.isFinite(Number(n))) return '--';
	return `${Number(n).toFixed(decimals)}%`;
}

// =============== Loader（循环提示 + 进度） ===============
function CyclingLoader(props: { isLoading: boolean; stages?: { text: string; duration: number }[] }) {
	const { isLoading, stages = [
		{ text: 'Generating Report', duration: 2000 },
		{ text: 'Loading Financials', duration: 2000 },
		{ text: 'Analyzing Statements', duration: 2000 },
		{ text: 'Generating Insights', duration: 2000 },
		{ text: 'Finalizing Report', duration: 3000 },
	] } = props;
	const [idx, setIdx] = useState(0);
	const [progress, setProgress] = useState(0);
	const rafRef = useRef<number | null>(null);
	const timeoutRef = useRef<NodeJS.Timeout | null>(null);
	const bg = useColorModeValue('white', 'navy.800');
	useEffect(() => {
		if (!isLoading) {
			if (rafRef.current) cancelAnimationFrame(rafRef.current);
			setProgress(100);
			return;
		}
		let start: number | null = null;
		let localIdx = 0;
		const animate = (ts: number) => {
			if (!start) start = ts;
			const elapsed = ts - start;
			const stage = stages[localIdx % stages.length];
			const stageFrac = Math.min(1, elapsed / stage.duration);
			const perStage = 95 / stages.length; // 0~95 循环
			setProgress(Math.min(95, localIdx * perStage + stageFrac * perStage));
			if (stageFrac >= 1) {
				localIdx += 1;
				setIdx((v) => (v + 1) % stages.length);
				start = ts;
			}
			rafRef.current = requestAnimationFrame(animate);
		};
		rafx: {
			if (rafRef.current) cancelAnimationFrame(rafRef.current);
			rafRef.current = requestAnimationFrame(animate);
		}
		return () => {
			if (rafRef.current) cancelAnimationFrame(rafRef.current);
			if (timeoutRef.current) clearTimeout(timeoutRef.current);
		};
	}, [isLoading, stages]);
	if (!isLoading) return null;
	return (
		<Box bg={bg} p={{ base: 6, md: 8 }} borderRadius="md" textAlign="center">
			<Progress size="sm" borderRadius="md" value={progress} mb={3} />
			<Text fontWeight="600">{stages[idx]?.text || 'Loading'}<AnimatedEllipsis /></Text>
		</Box>
	);
}
function AnimatedEllipsis() {
	const [dots, setDots] = useState('');
	useEffect(() => {
		const id = setInterval(() => setDots((d) => (d.length >= 3 ? '' : d + '.')), 450);
		return () => clearInterval(id);
	}, []);
	return <>{dots}</>;
}

// =============== AI 报告子组件 ===============
function AiReportHeader(props: { symbol: string; companyName: string; onDownload: () => void }) {
	const muted = useColorModeValue('gray.500', 'secondaryGray.500');
	const { t } = useTranslation();
	return (
		<HStack justify="space-between" mb={4}>
			<Box>
				<Heading size="md">{t('innox/charting:research.aiReport')}</Heading>
				<Text fontSize="sm" color={muted}>{props.companyName ? `${props.companyName} (${props.symbol})` : props.symbol}</Text>
			</Box>
			<HStack>
				<Link href={`/innox/charting/valuation?symbol=${encodeURIComponent(props.symbol)}`} prefetch>
					<Button size="sm" variant="outline">{t('innox/charting:research.gotoValuation')}</Button>
				</Link>
				<Button size="sm" onClick={props.onDownload}>{t('innox/charting:research.downloadReport')}</Button>
			</HStack>
		</HStack>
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
function SectionCard(props: { title: string; children?: React.ReactNode; mt?: number | string }) {
	const cardBg = useColorModeValue('white', 'navy.800');
	return (
		<Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="md" mt={props.mt}>
			<Heading size="sm" mb={3}>{props.title}</Heading>
			{props.children}
		</Box>
	);
}

// =============== 数据获取 Hooks ===============
function useCompanyBasics(symbol: string) {
	const [loading, setLoading] = useState(true);
	const [companyName, setCompanyName] = useState<string>('');
	const [overview, setOverview] = useState<any | null>(null);
	const [finSummary, setFinSummary] = useState<any | null>(null);
	const [candles, setCandles] = useState<CandlePoint[]>([]);
	const [volumes, setVolumes] = useState<VolumePoint[]>([]);
	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				setLoading(true);
				const [instRes, ovRes, fsRes, barsRes] = await Promise.all([
					fetch(`/api/innox/charting/instrument?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}`),
					fetch(`/api/innox/charting/overview?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}`),
					fetch(`/api/innox/charting/financials/summary?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}`),
					fetch(`/api/innox/charting/bars?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}&range=5y`),
				]);
				const [inst, ov, fs, bars] = await Promise.all([
					instRes.json().catch(() => null),
					ovRes.json().catch(() => null),
					fsRes.json().catch(() => null),
					barsRes.json().catch(() => null),
				]);
				if (aborted) return;
				setCompanyName(inst?.data?.name || '');
				setOverview(ov?.data || null);
				setFinSummary(fs?.data || null);
				const series = bars?.data?.data || bars?.data?.series || [];
				const nextCandles: CandlePoint[] = series.map((p: any) => ({
					x: p.time || p.t || p.date || p.timestamp || p[0],
					y: [Number(p.open ?? p.o ?? p[1]), Number(p.high ?? p.h ?? p[2]), Number(p.low ?? p.l ?? p[3]), Number(p.close ?? p.c ?? p[4])],
				})).filter((d: CandlePoint) => d.y.every((v) => Number.isFinite(v)));
				const nextVolumes: VolumePoint[] = series.map((p: any) => ({ x: p.time || p.t || p.date || p.timestamp || p[0], y: Number(p.volume ?? p.v ?? p[5] ?? 0) })).filter((d: VolumePoint) => Number.isFinite(d.y));
				setCandles(nextCandles);
				setVolumes(nextVolumes);
			} finally {
				setLoading(false);
			}
		})();
		return () => { aborted = true; };
	}, [symbol]);
	return { loading, companyName, overview, finSummary, candles, volumes };
}

function companyAnalysis_useCompanyResearchReport(symbol: string, company: { name?: string } | null) {
	const [data, setData] = useState<any | null>(null);
	const [isLoading, setIsLoading] = useState<boolean>(true);
	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				setIsLoading(true);
				// 改為後端 graph 生成 + 本地緩存的報告接口
				const res = await fetch(`/api/innox/research/report?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}`);
				const json = await res.json().catch(() => null);
				if (aborted) return;
				if (json?.success && typeof json?.markdown === 'string') setData({ report: json.markdown, cached: !!json.cached });
				else setData(null);
			} finally {
				setIsLoading(false);
			}
		})();
		return () => { aborted = true; };
	}, [symbol, company?.name]);
	return { data, isLoading, isError: false };
}

function companyAnalysis_useMorningstarResearch(company: any | null) {
	// 这里仅提供占位：真实实现需后端代理鉴权。
	const [data, setData] = useState<any[] | null>(null);
	const [isLoading, setIsLoading] = useState<boolean>(false);
	return { data, isLoading, isError: false };
}

// =============== 主页面 ===============
export default function ResearchPage() {
	const { t } = useTranslation();
	const symbol = useSymbolFromQuery('0700:HK');
	const { loading, companyName, overview, finSummary, candles, volumes } = useCompanyBasics(symbol);
	const company = useMemo(() => ({ name: companyName, identifier: symbol }), [companyName, symbol]);
	const { data: aiData, isLoading: reportLoading } = companyAnalysis_useCompanyResearchReport(symbol, company);
	const { data: morningstarReports } = companyAnalysis_useMorningstarResearch(company);

	const isLoading = loading || reportLoading || !aiData; // 三方就緒態綜合
	// 暴力默認顯示 Morningstar Tab
	const hasMorningstar = true;
	const cardBg = useColorModeValue('white', 'navy.800');
	const aiSummaryColor = useColorModeValue('gray.600', 'secondaryGray.500');
	const reportTextColor = useColorModeValue('gray.700', 'gray.200');
	const msMutedColor = useColorModeValue('gray.600', 'secondaryGray.500');

	// 指标
	const revenueTTM = finSummary?.ttm?.revenue ?? finSummary?.revenueTTM ?? overview?.financials?.revenueTTM ?? null;
	const netMargin = finSummary?.ttm?.netMargin ?? finSummary?.ratios?.netMargin ?? null;
	const roe = finSummary?.ratios?.roe ?? finSummary?.ttm?.roe ?? null;
	const pe = overview?.pe ?? overview?.valuation?.pe ?? overview?.basic?.pe ?? null;
	const pb = overview?.pb ?? overview?.valuation?.pb ?? overview?.basic?.pb ?? null;
	const dividendYield = overview?.dividendYield ?? overview?.dividends?.yield ?? overview?.basic?.dividendYield ?? null;
	const beta = overview?.beta ?? overview?.risk?.beta ?? null;

	const aiSummary = useMemo(() => {
		const items: string[] = [];
		if (Number.isFinite(Number(revenueTTM))) items.push(`營收TTM約 ${formatAbbr(revenueTTM)}`);
		if (Number.isFinite(Number(netMargin))) items.push(`淨利率 ${formatPct(netMargin)}`);
		if (Number.isFinite(Number(roe))) items.push(`ROE ${formatPct(roe)}`);
		if (Number.isFinite(Number(pe))) items.push(`PE ${formatNumber(pe)}`);
		if (Number.isFinite(Number(pb))) items.push(`PB ${formatNumber(pb)}`);
		return items.length ? `${t('innox/charting:research.aiSummaryPrefix')}${items.join('，')}。` : t('innox/charting:research.noSummary');
	}, [revenueTTM, netMargin, roe, pe, pb]);

	// 將 AI 報告首行標題修正為“# <symbol(.HK)>（<companyName>）研究報告”
	const fixedReport = useMemo(() => {
		const raw = typeof aiData?.report === 'string' ? aiData.report : '';
		const symDot = toHKApiSymbol(symbol); // 轉為 0008.HK
		const title = `# ${symDot}（${companyName || symDot}） ${t('innox/charting:research.reportTitleSuffix')}`;
		if (!raw) return title;
		const lines = String(raw).split(/\r?\n/);
		if (lines.length > 0 && /^\s*#/.test(lines[0] || '')) {
			lines[0] = title;
			return lines.join('\n');
		}
		return [title, '', raw].join('\n');
	}, [aiData?.report, companyName, symbol]);



	return (
		<Box>
			{/* 顶部 Tab + 下载按钮（Morningstar Tab 动态存在） */}
			<HStack mb={4} justify="space-between">
				<HStack spacing={2}>
					<Button size="sm" variant="solid">{t('innox/charting:research.aiGenerated')}</Button>
					{hasMorningstar && (
						<Link href={`/innox/charting/research?symbol=${encodeURIComponent(symbol)}&view=morningstar`} prefetch>
							<Button size="sm" variant="ghost">{t('innox/charting:research.morningstar')}</Button>
						</Link>
					)}
				</HStack>
			</HStack>

			{/* 加载器 */}
			<CyclingLoader isLoading={isLoading} />

			{/* 就绪后渲染 AI 报告 */}
			{!isLoading && (
				<Box id="report-content">
					<Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={6}>
						<GridItem>
							<SectionCard title={t('innox/charting:research.priceChart')}>
								{candles.length === 0 ? (
									<Box h={400} display="flex" alignItems="center" justifyContent="center"><Spinner /></Box>
								) : (
									<KLineChart symbol={symbol} candles={candles} volumes={volumes} height={400} />
								)}
							</SectionCard>
							<SectionCard title={t('innox/charting:research.companyStats')} mt={6}>
								<SimpleGrid columns={{ base: 2, md: 3 }} gap={4}>
									<Metric label={t('innox/charting:research.revenueTTM')} value={formatAbbr(revenueTTM)} />
									<Metric label={t('innox/charting:research.netMargin')} value={formatPct(netMargin)} />
									<Metric label={t('innox/charting:research.roe')} value={formatPct(roe)} />
									<Metric label={t('innox/charting:research.peTTM')} value={formatNumber(pe)} />
									<Metric label={t('innox/charting:research.pb')} value={formatNumber(pb)} />
									<Metric label={t('innox/charting:research.dividendYield')} value={formatPct(dividendYield)} />
									<Metric label={t('innox/charting:research.beta')} value={formatNumber(beta)} />
								</SimpleGrid>
							</SectionCard>
							<SectionCard title={t('innox/charting:research.aiSummary')} mt={6}>
								<Text fontSize="sm" color={aiSummaryColor}>{aiSummary}</Text>
							</SectionCard>
						</GridItem>
						<GridItem>
							<SectionCard title={t('innox/charting:research.aiReportContent')}>
								<Box>
									<Text whiteSpace="pre-wrap" fontSize="sm" color={reportTextColor}>
										{fixedReport}
									</Text>
								</Box>
							</SectionCard>
						</GridItem>
					</Grid>
				</Box>
			)}

	
		</Box>
	);
} 