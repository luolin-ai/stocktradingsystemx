'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Box, Heading, SimpleGrid, Text, useColorModeValue, Grid, GridItem, Button, Flex, useBreakpointValue } from '@chakra-ui/react';
import KLineChart, { CandlePoint, VolumePoint } from '../../copilot/components/KLineChart';
import { useSymbolFromQuery } from '../_hooks/useSymbol';
import LoadingBlock from '../_components/LoadingBlock';
import QuantRating from '../_components/QuantRating';
import { useTranslation } from 'react-i18next';

function formatNumber(n?: number | null, decimals = 2): string { if (!Number.isFinite(Number(n))) return '--'; return Number(n).toFixed(decimals); }
function formatAbbr(n?: number | null): string { if (!Number.isFinite(Number(n))) return '--'; const v = Number(n); if (Math.abs(v) >= 1e12) return (v/1e12).toFixed(2)+'T'; if (Math.abs(v) >= 1e9) return (v/1e9).toFixed(2)+'B'; if (Math.abs(v) >= 1e6) return (v/1e6).toFixed(2)+'M'; if (Math.abs(v) >= 1e3) return (v/1e3).toFixed(2)+'K'; return v.toFixed(2); }
function decodeEntities(s?: string): string {
	try {
		if (!s) return '';
		let out = String(s);
		const map: Record<string,string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
		let prev = '';
		for (let i = 0; i < 4 && out !== prev; i++) {
			prev = out;
			// 先解常見命名實體
			out = out.replace(/&(amp|lt|gt|quot|#39);/g, (m) => map[m] || m);
			// 特例：&amp;#40; 這類被二次轉義的數字實體
			out = out.replace(/&amp;#(x?[0-9a-fA-F]+);/g, '&#$1;');
			// 數字實體
			out = out.replace(/&#(x?[0-9a-fA-F]+);/g, (_, g1) => {
				try { const n = String(g1).toLowerCase().startsWith('x') ? parseInt(String(g1).slice(1), 16) : parseInt(String(g1), 10); return String.fromCodePoint(n); } catch { return _; }
			});
		}
		return out;
	} catch { return String(s || ''); }
}

export default function OverviewPage() {
	const { t } = useTranslation();
	const symbol = useSymbolFromQuery('0700:HK');
	const [loading, setLoading] = useState<boolean>(true);
	const [candles, setCandles] = useState<CandlePoint[]>([]);
	const [volumes, setVolumes] = useState<VolumePoint[]>([]);
	const [company, setCompany] = useState<any | null>(null);
	const [profile, setProfile] = useState<any | null>(null);
	const [priceObj, setPriceObj] = useState<any | null>(null);
	const [meta, setMeta] = useState<any | null>(null);
	const [rawOv, setRawOv] = useState<any | null>(null);
	const textSecondary = useColorModeValue('gray.500', 'secondaryGray.500');
	const cardBg = useColorModeValue('white', 'navy.800');
	const [qrOverall, setQrOverall] = useState<number | null>(null);
	const [qrFactors, setQrFactors] = useState<any | null>(null);
	const chartHeight = useBreakpointValue({ base: 360, md: 480, lg: 560, xl: 640 }) || 480;
	const gridRef = useRef<HTMLDivElement | null>(null);
	const [colLayout, setColLayout] = useState<'fixed' | 'balanced'>('balanced');
	const leftRef = useRef<HTMLDivElement | null>(null);
	const [leftHeight, setLeftHeight] = useState<number>(0);

	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				setLoading(true);
				const [ovRes, prRes] = await Promise.all([
					fetch(`/api/innox/upstream/overview?symbol=${encodeURIComponent(symbol)}&modules=price,summaryProfile,assetProfile,financialData,defaultKeyStatistics,summaryDetail`, { cache: 'no-store' }),
					fetch(`/api/innox/upstream/prices/range?symbol=${encodeURIComponent(symbol)}&range=5y&interval=1d&include_meta=true`, { cache: 'no-store' }),
				]);
			const [ov, pr] = await Promise.all([ovRes.json().catch(() => null), prRes.json().catch(() => null)]);
			if (aborted) return;
			if (ov?.success) {
				setCompany(ov?.data?.company || null);
				setProfile(ov?.data?.profile || null);
				setPriceObj(ov?.data?.price || null);
				setRawOv(ov?.raw || null);
			}
			if (pr?.success) {
				const rows: any[] = Array.isArray(pr?.data?.candles) ? pr.data.candles : [];
				const nextCandles: CandlePoint[] = rows
					.map((p: any) => {
						const t = Number(p.time) || 0;
						const o = Number(p.open ?? 0);
						const h = Number(p.high ?? 0);
						const l = Number(p.low ?? 0);
						const c = Number(p.close ?? 0);
						if (!(t > 0 && [o,h,l,c].every(Number.isFinite))) return null;
						return { x: t, y: [o,h,l,c] as [number, number, number, number] } as CandlePoint;
					})
					.filter((d: CandlePoint | null): d is CandlePoint => !!d);
				const nextVolumes: VolumePoint[] = rows
					.map((p: any) => {
						const t = Number(p.time) || 0;
						const v = Number(p.volume ?? 0);
						if (!(t > 0 && Number.isFinite(v))) return null;
						return { x: t, y: v } as VolumePoint;
					})
					.filter((d: VolumePoint | null): d is VolumePoint => !!d);
				setCandles(nextCandles);
				setVolumes(nextVolumes);
				setMeta(pr?.data?.meta || null);
			}
			// 后端量化评分
			try {
				const qr = await fetch(`/api/innox/quant/rating?symbol=${encodeURIComponent(symbol)}&normalize=industry&calibrate=optimistic`, { cache: 'no-store' }).then(r => r.json());
				if (qr?.success) {
					const useOverall = (qr?.calibrated?.overall ?? qr?.normalized?.overall ?? qr?.overall) ?? null;
					const useFactors = (qr?.calibrated?.factors ?? qr?.normalized?.factors ?? qr?.factors) ?? null;
					setQrOverall(useOverall);
					setQrFactors(useFactors);
				} else {
					setQrOverall(null);
					setQrFactors(null);
				}
			} catch { setQrOverall(null); setQrFactors(null); }
		} finally { setLoading(false); }
		})();
		return () => { aborted = true; };
	}, [symbol]);

	useEffect(() => {
		const el = gridRef.current;
		if (!el) return;
		const ro = new ResizeObserver(() => {
			try {
				const w = el.clientWidth;
				// 在寬度不足 1200px 時使用均分，寬度足夠時使用左寬右窄
				setColLayout(w < 1200 ? 'balanced' : 'fixed');
			} catch {}
		});
		ro.observe(el);
		return () => ro.disconnect();
	}, []);

	useEffect(() => {
		if (!leftRef.current) return;
		const el = leftRef.current;
		const ro = new ResizeObserver(() => {
			try { setLeftHeight(el.offsetHeight || 0); } catch {}
		});
		ro.observe(el);
		return () => ro.disconnect();
	}, []);

	const summary = decodeEntities(profile?.longBusinessSummary || '');
	const industry = decodeEntities(profile?.industry || '--');
	const sector = decodeEntities(profile?.sector || '--');
	const employees = Number.isFinite(Number(profile?.fullTimeEmployees)) ? String(profile.fullTimeEmployees) : '--';
	const website = profile?.website || '';
	const address1 = decodeEntities(profile?.address1 || '');
	const address2 = decodeEntities(profile?.address2 || '');
	const city = decodeEntities(profile?.city || '--');
	const stateCode = decodeEntities(profile?.state || '');
	const zip = decodeEntities(profile?.zip || '');
	const country = decodeEntities(profile?.country || '--');
	const phone = decodeEntities(profile?.phone || '');
	const currency = (company?.currencySymbol || priceObj?.currencySymbol || company?.currency || priceObj?.currency || '--');
	const exchangeName = (company?.exchangeName || priceObj?.exchangeName || company?.exchange || priceObj?.exchange || '--');
	const weekHigh = Number.isFinite(Number(meta?.fiftyTwoWeekHigh)) ? Number(meta.fiftyTwoWeekHigh) : null;
	const weekLow = Number.isFinite(Number(meta?.fiftyTwoWeekLow)) ? Number(meta?.fiftyTwoWeekLow) : null;
	const marketCap = (priceObj?.marketCap ?? profile?.marketCap ?? company?.marketCap ?? ovCapFromMeta(meta));
	const num = (v: any): number | null => { const n = Number(v); return Number.isFinite(n) ? n : null; };
	const last = num(priceObj?.regularMarketPrice?.raw ?? priceObj?.regularMarketPrice);
	const chg = num(priceObj?.regularMarketChange?.raw ?? priceObj?.regularMarketChange);
	let chgPct = num(priceObj?.regularMarketChangePercent?.raw ?? priceObj?.regularMarketChangePercent);
	if (chgPct != null && Math.abs(chgPct) <= 1) chgPct = chgPct * 100;
	const dayHigh = num(priceObj?.regularMarketDayHigh?.raw ?? priceObj?.regularMarketDayHigh);
	const dayLow = num(priceObj?.regularMarketDayLow?.raw ?? priceObj?.regularMarketDayLow);
	const open = num(priceObj?.regularMarketOpen?.raw ?? priceObj?.regularMarketOpen);
	const prevClose = num(priceObj?.regularMarketPreviousClose?.raw ?? priceObj?.regularMarketPreviousClose);
	const volume = num(priceObj?.regularMarketVolume?.raw ?? priceObj?.regularMarketVolume);
	const officers: any[] = (rawOv?.result?.[0]?.assetProfile?.companyOfficers || [])
		.sort((a: any, b: any) => (b?.age || 0) - (a?.age || 0))
		.filter((o: any) => o?.name && o?.title);
	const risk = rawOv?.result?.[0]?.assetProfile || {};
	// 移除不準確的 maxAge 計算，僅根據接口字段渲染內容
	const irWebsite = rawOv?.result?.[0]?.assetProfile?.irWebsite || rawOv?.result?.[0]?.summaryProfile?.irWebsite || '';
	const marketStateLabel = priceObj?.marketState || '';
	const postPrice = num(priceObj?.postMarketPrice?.raw ?? priceObj?.postMarketPrice);
	const postChg = num(priceObj?.postMarketChange?.raw ?? priceObj?.postMarketChange);
	let postChgPct = num(priceObj?.postMarketChangePercent?.raw ?? priceObj?.postMarketChangePercent);
	if (postChgPct != null && Math.abs(postChgPct) <= 1) postChgPct = postChgPct * 100;
	const postTime = Number(priceObj?.postMarketTime) || null;
	const ovnPrice = num(priceObj?.overnightMarketPrice?.raw ?? priceObj?.overnightMarketPrice);
	const ovnChg = num(priceObj?.overnightMarketChange?.raw ?? priceObj?.overnightMarketChange);
	let ovnChgPct = num(priceObj?.overnightMarketChangePercent?.raw ?? priceObj?.overnightMarketChangePercent);
	if (ovnChgPct != null && Math.abs(ovnChgPct) <= 1) ovnChgPct = ovnChgPct * 100;
	const ovnTime = Number(priceObj?.overnightMarketTime) || null;

	const chartContainerPad = useBreakpointValue({ base: 32, md: 48, lg: 48, xl: 48 }) || 0;
	const derivedChartHeight = Math.max(320, (leftHeight || 0) > 0 ? Math.max(200, leftHeight - chartContainerPad) : chartHeight);
	const rightTotalHeight = derivedChartHeight + chartContainerPad;
	const nextSectionTopGap = Math.max(0, rightTotalHeight - (leftHeight || 0));

	function formatTs(ts?: number | null) {
		if (!ts) return '';
		try { return new Date(ts * 1000).toLocaleString(); } catch { return ''; }
	}

	return (
		<Box>
			<Grid ref={gridRef as any} templateColumns={{ base: '1fr', lg: (colLayout === 'balanced' ? '1fr 1fr' : 'minmax(520px, 1fr) minmax(720px, 2fr)') }} gap={{ base: 4, md: 6 }}>
				{/* 左侧：先显示股价资讯，其次公司概况 */}
				<GridItem minW={0}>
					<Box ref={leftRef} sx={{ display: 'flow-root' }}>
						<Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="md">
							<SectionTitle title={t('innox/charting:overview.priceInfo')} />
							{loading ? (
								<LoadingBlock height={160} />
							) : (
								<SimpleGrid columns={{ base: 2, md: 3 }} gap={4}>
									<Metric label={t('innox/charting:overview.change')} value={(chg != null && chgPct != null) ? `${chg >= 0 ? '+' : ''}${currency}${formatNumber(chg, 2)} (${formatNumber(chgPct, 2)}%)` : '--'} />
									<Metric label={t('innox/charting:overview.highLow')} value={(dayHigh != null && dayLow != null) ? `${currency}${formatNumber(dayHigh)} / ${currency}${formatNumber(dayLow)}` : '--'} />
									<Metric label={t('innox/charting:overview.open')} value={open != null ? `${currency}${formatNumber(open)}` : '--'} />
									<Metric label={t('innox/charting:overview.prevClose')} value={prevClose != null ? `${currency}${formatNumber(prevClose)}` : '--'} />
									<Metric label={t('innox/charting:overview.volume')} value={volume != null ? formatAbbr(volume) : '--'} />
									<Metric label={t('innox/charting:overview.marketCap')} value={formatAbbr(marketCap?.raw ?? marketCap)} />
								</SimpleGrid>
							)}
							{!loading && (postPrice != null || ovnPrice != null) && (
								<Box mt={3}>
									{postPrice != null && (
										<Text fontSize="xs" color={textSecondary}>{t('innox/charting:overview.postMarket')}{`${currency}${formatNumber(postPrice, 2)}`} {postChg != null && postChgPct != null ? `${postChg >= 0 ? '+' : ''}${currency}${formatNumber(postChg, 2)} (${formatNumber(postChgPct, 2)}%)` : ''} {postTime ? `· ${formatTs(postTime)}` : ''}</Text>
									)}
									{ovnPrice != null && (
										<Text fontSize="xs" color={textSecondary}>{t('innox/charting:overview.overnight')}{`${currency}${formatNumber(ovnPrice, 2)}`} {ovnChg != null && ovnChgPct != null ? `${ovnChg >= 0 ? '+' : ''}${currency}${formatNumber(ovnChg, 2)} (${formatNumber(ovnChgPct, 2)}%)` : ''} {ovnTime ? `· ${formatTs(ovnTime)}` : ''}</Text>
									)}
								</Box>
							)}
						</Box>

						<Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="md" mt={6}>
							<SectionTitle title={t('innox/charting:overview.companyProfile')} />
							{loading ? (
								<LoadingBlock height={160} />
							) : (
								<>
									<Text color={textSecondary} fontSize="sm" noOfLines={{ base: 6, md: 10 }}>{summary || t('innox/charting:overview.noSummary')}</Text>
									{(address1 || address2 || city || stateCode || zip || country) && (
										<Box mt={3}>
											<Text fontSize="xs" color={textSecondary}>
												{address1 && `${address1}`}
												{address2 && address1 && ', '}
												{address2 && `${address2}`}
												{(address1 || address2) && (city || stateCode) && ', '}
												{city && `${city}`}
												{stateCode && city && ', '}
												{stateCode && `${stateCode}`}
												{zip && (city || stateCode) && ` ${zip}`}
												{(address1 || address2 || city || stateCode) && country && ', '}
												{country && `${country}`}
											</Text>
										</Box>
									)}
									{phone && (
										<Text fontSize="xs" color={textSecondary} mt={1}>{t('innox/charting:overview.phone')}{phone}</Text>
									)}
									{website && (
										<Text fontSize="xs" color={textSecondary} mt={2}>{t('innox/charting:overview.website')}<a href={website} target="_blank" rel="noreferrer">{website}</a></Text>
									)}
									{irWebsite && (
										<Text fontSize="xs" color={textSecondary} mt={1}>{t('innox/charting:overview.ir')}<a href={irWebsite} target="_blank" rel="noreferrer">{irWebsite}</a></Text>
									)}
									<Box mt={4}>
										<Heading size="xs" mb={2}>{t('innox/charting:overview.keyInfo')}</Heading>
										<SimpleGrid columns={{ base: 2, md: 3 }} gap={4}>
											<Metric label={t('innox/charting:overview.industry')} value={industry} />
											<Metric label={t('innox/charting:overview.sector')} value={sector} />
											<Metric label={t('innox/charting:overview.marketCap')} value={formatAbbr(marketCap?.raw ?? marketCap)} />
											<Metric label={t('innox/charting:overview.high52w')} value={weekHigh != null ? formatNumber(weekHigh) : '--'} />
											<Metric label={t('innox/charting:overview.low52w')} value={weekLow != null ? formatNumber(weekLow) : '--'} />
										</SimpleGrid>
									</Box>
								</>
							)}
						</Box>
					</Box>
				</GridItem>

				{/* 右侧：纯图表（关闭画线） */}
				<GridItem minW={0}>
					<Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="md" h="100%">
						{loading ? <LoadingBlock height={derivedChartHeight} /> : <KLineChart symbol={symbol} candles={candles} volumes={volumes} height={derivedChartHeight} aspectRatio={947/666} />} 
					</Box>
				</GridItem>
			</Grid>

			{/* 量化綜合評分區塊已移除 */}

			{/* 移除 风险与治理 与 管理層與薪酬 区块 */}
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

function SectionTitle(props: { title: string; mb?: number | string }) {
	const barColor = useColorModeValue('brand.500', 'brand.400');
	return (
		<Flex align="center" mb={props.mb ?? 3}>
			<Box w="8px" h="18px" borderRadius="4px" bg={barColor} mr={2} />
			<Heading size="sm">{props.title}</Heading>
		</Flex>
	);
}

function FlexRow(props: { name?: string; title?: string; pay?: string }) {
	const sub = useColorModeValue('gray.500', 'secondaryGray.500');
	return (
		<Box py={2} borderTopWidth="1px" _first={{ borderTopWidth: 0 }}>
			<Text fontWeight="700">{props.name || '—'}</Text>
			<Text fontSize="sm" color={sub}>{[props.title, props.pay ? `薪酬 ${props.pay}` : undefined].filter(Boolean).join(' · ')}</Text>
		</Box>
	);
}

function ovCapFromMeta(meta?: any) {
	const raw = meta?.marketCap?.raw ?? meta?.marketCap;
	if (Number.isFinite(Number(raw))) return { raw: Number(raw) };
	return undefined;
} 