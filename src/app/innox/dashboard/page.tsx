'use client';

import React, { useState, useEffect } from 'react';
import {
  Box,
  Flex,
  Text,
  Heading,
  VStack,
  HStack,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
  Button,
  useToast,
  Grid,
  GridItem,
  Badge,
  Icon,
  Link,
  useColorModeValue,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
} from '@chakra-ui/react';
import { 
  MdTrendingUp, 
  MdTrendingDown, 
  MdAccountBalance,
  MdShowChart,
  MdSettings,
  MdLogout,
  MdRefresh
} from 'react-icons/md';
import Card from '../../../components/card/Card';
import { getUserProfile, logout } from '../../../utils/api/auth';
import { getTradingDashboard, fetchYahooChart } from '../../../utils/api/trading';
import { getAuthToken, clearAuthToken } from '../../../utils/api/request';
import { Converter } from 'opencc-js';
import { INNOX_SETTINGS_PATH } from 'utils/paths';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import { useAuthContext } from '../../../contexts/AuthContext';
import LineAreaChart from '../../../components/charts/LineAreaChart';
import CandleChart from '../../../components/charts/CandleChart';
import { VSeparator } from '../../../components/separator/Separator';
import Balance from '../../../components/admin/dashboards/default/Balance';
import DailyTraffic from '../../../components/admin/dashboards/default/DailyTraffic';
import ProjectStatus from '../../../components/admin/dashboards/default/ProjectStatus';
import ProfitEstimation from '../../../components/admin/dashboards/default/ProfitEstimation';
import MostVisitedTable from '../../../components/admin/dashboards/default/MostVisitedTable';
import tableDataMostVisited from '../../../variables/dashboards/default/tableDataMostVisited';
const toHK = Converter({ from: 'cn', to: 'hk' });
// 轻量 Card 部件，避免依赖 Chakra Card 的样式上下文
const CardHeader = (props: any) => <Box mb={3} {...props} />;
const CardBody = (props: any) => <Box {...props} />;
const AnyModal: any = Modal;

interface MarketItem { code:string; name:string; lastPrice:number; ratio:string; increase:string; status:string; logo?:string|null }

export default function INNOXDashboard() {
  const { t } = useTranslation();
  // 采用与 layout.tsx 相同的配色变量
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');
  const brandColor = useColorModeValue('brand.500', 'brand.400');
  const grayBg = useColorModeValue('gray.50', 'navy.700');
  const grayHoverBg = useColorModeValue('gray.100', 'navy.600');
  // 图表颜色（按主题适配）
  const chartThemeMode = useColorModeValue('light', 'dark');
  const chartGridColor = useColorModeValue('var(--chakra-colors-secondaryGray-200)', 'rgba(255,255,255,0.12)');
  const chartAxisColor = useColorModeValue('var(--chakra-colors-secondaryGray-600)', 'rgba(255,255,255,0.7)');
  const pageBg = useColorModeValue('gray.50', 'navy.900');
  // 卡片附加边框（背景与阴影交给主题 Card）
  const cardProps = { borderWidth: '1px', borderColor } as const;
  // 市场快照子项主题变量
  const snapshotItemBg = useColorModeValue('white', 'navy.700');
  const snapshotSubtleColor = useColorModeValue('gray.500', 'whiteAlpha.700');
  // 市场状态卡片头部按钮风格（参考 admin/main/account/billing/Market.tsx）
  const statusTitleColor = useColorModeValue('secondaryGray.900', 'white');
  const statusIconColor = useColorModeValue('brand.500', 'white');
  const statusBtnBg = useColorModeValue('secondaryGray.300', 'whiteAlpha.100');
  const statusBtnHover = useColorModeValue({ bg: 'secondaryGray.400' }, { bg: 'whiteAlpha.50' });
  const statusBtnFocus = useColorModeValue({ bg: 'secondaryGray.300' }, { bg: 'whiteAlpha.100' });
  // 市场状态面板与文字
  const statusPanelBg = useColorModeValue('linear-gradient(180deg, #F8FBFF 0%, #F2F6FF 100%)', 'linear-gradient(180deg, rgba(27,37,75,0.9) 0%, rgba(17,28,68,0.8) 100%)');
  const statusMutedColor = useColorModeValue('secondaryGray.600', 'whiteAlpha.700');
  const statusPanelShadow = useColorModeValue('0 8px 20px rgba(112,144,176,0.15)', 'inset 0 1px 0 rgba(255,255,255,0.06)');
  const statusItemBg = useColorModeValue('whiteAlpha.800', 'whiteAlpha.100');
  // i18n 文案
  const labelStatusTitle = t('innox/dashboard:market.status', { defaultValue: '市場狀態' }) as string;
  const labelHK = t('innox/dashboard:news.tabs.hk', { defaultValue: '港股' }) as string;
  const labelUS = t('innox/dashboard:news.tabs.us', { defaultValue: '美股' }) as string;
  const labelOpen = t('innox/dashboard:market.open', { defaultValue: '開盤' }) as string;
  const labelClose = t('innox/dashboard:market.close', { defaultValue: '收盤' }) as string;
  const labelUpdatedAt = t('innox/dashboard:updatedAt', { defaultValue: '更新時間' }) as string;
  const labelRefresh = t('innox/dashboard:refresh', { defaultValue: '刷新' }) as string;
  const labelIndexTitle = t('innox/dashboard:index.title', { defaultValue: '指數走勢' }) as string;
  const labelHSIName = t('innox/dashboard:index.hsiName', { defaultValue: '恒生指數' }) as string;
  const labelSPXName = t('innox/dashboard:index.spxName', { defaultValue: '標普500' }) as string;
  const labelHSITicker = t('innox/dashboard:index.hsiTicker', { defaultValue: 'HK: HSI' }) as string;
  const labelSPXTicker = t('innox/dashboard:index.spxTicker', { defaultValue: 'US: SPX' }) as string;
  const labelNoData = t('innox/dashboard:noData', { defaultValue: '暫無數據' }) as string;
  const [user, setUser] = useState<any>(null);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const router = useRouter();
  const auth = useAuthContext();
  
  // 会员状态检查
  useEffect(() => {
    if (auth.user) {
      if (auth.user.membershipStatus === 'pending' || auth.user.membershipStatus === 'expired') {
        router.push('/innox/pending-approval');
      }
    }
  }, [auth.user, router]);
  
  const [marketSnap, setMarketSnap] = useState<MarketItem[]>([]);
  const [newsItems, setNewsItems] = useState<any[]>([]);
  const [newsTag, setNewsTag] = useState<'美股' | '港股' | 'A股'>('美股');
  const [newsShowCount, setNewsShowCount] = useState<number>(20);
  const [marketLoading, setMarketLoading] = useState(false);
  const [newsLoading, setNewsLoading] = useState(false);
  const [statusTopLine, setStatusTopLine] = useState<string>('');
  const [statusBottomLine, setStatusBottomLine] = useState<string>('');
  const [statusTime, setStatusTime] = useState<string>('');
  const [hkStatusMessage, setHKStatusMessage] = useState<string>('');
  const [usStatusMessage, setUSStatusMessage] = useState<string>('');
  const [recHK, setRecHK] = useState<any[]>([]);
  const [recUS, setRecUS] = useState<any[]>([]);
  const [recLoading, setRecLoading] = useState(false);
  const [recTab, setRecTab] = useState<'hk'|'us'>('hk');
  const [bannerMarket, setBannerMarket] = useState<'america'|'asia'>('america');
  const [yfHK, setYfHK] = useState<{ gainers: string[]; losers: string[]; actives: string[] }>({ gainers: [], losers: [], actives: [] });
  const [yfLoading, setYfLoading] = useState(false);
  const [yfHKDetail, setYfHKDetail] = useState<{ gainers: any[]; losers: any[]; actives: any[] }>({ gainers: [], losers: [], actives: [] });
  const [yfActivesHK, setYfActivesHK] = useState<any[]>([]);
  const [yfActivesLoading, setYfActivesLoading] = useState(false);
  // 图表状态
  const [chartLoading, setChartLoading] = useState(false);
  const [chartSeries, setChartSeries] = useState<any[]>([]);
  const [chartOptions, setChartOptions] = useState<any>({});
  const [chartRange, setChartRange] = useState<'1D'|'1W'|'1M'|'1Y'|'ALL'>('1D');
  const [chartSymbol, setChartSymbol] = useState<'HSI'|'SPX'>('HSI');
  // 依据当前 series 计算统计值
  const chartStats = (() => {
    try {
      const data: any[] = chartSeries?.[0]?.data || [];
      if (!data.length) return null;
      const first = data[0]; const last = data[data.length - 1];
      const open = Array.isArray(first?.y) ? Number(first.y[0]) : Number(first?.y);
      const close = Array.isArray(last?.y) ? Number(last.y[3]) : Number(last?.y);
      let high = -Infinity; let low = Infinity; let volumeSum: number | null = null;
      for (const p of data) {
        if (Array.isArray(p?.y)) {
          const h = Number(p.y[1]); const l = Number(p.y[2]);
          if (isFinite(h)) high = Math.max(high, h);
          if (isFinite(l)) low = Math.min(low, l);
          const v = (p.y as any)[4];
          if (v != null && isFinite(Number(v))) volumeSum = (volumeSum || 0) + Number(v);
        }
      }
      if (!isFinite(high)) high = NaN; if (!isFinite(low)) low = NaN;
      return { open, close, high, low, volumeSum };
    } catch { return null; }
  })();
  // 市场开盘状态
  const [marketOpenHK, setMarketOpenHK] = useState<boolean>(false);
  const [marketOpenUS, setMarketOpenUS] = useState<boolean>(false);
  // 新闻 Modal
  const [isNewsOpen, setIsNewsOpen] = useState(false);
  const openNews = () => setIsNewsOpen(true);
  const closeNews = () => setIsNewsOpen(false);

  useEffect(() => {
    loadDashboardData();
    const timer = setInterval(refreshMarkets, 60_000);
    refreshMarkets();
    loadNews('美股', 100);
    loadYFScreenerHK();
    loadChart('1D', chartSymbol);
    return () => clearInterval(timer);
  }, []);
  useEffect(()=>{ loadChart(chartRange, chartSymbol); }, [chartSymbol]);

  async function loadMarkets(marketArg?: 'america'|'asia') {
    try {
      setMarketLoading(true);
      const market = marketArg ?? bannerMarket;
      const r = await fetch(`/api/innox/markets/banner?market=${encodeURIComponent(market)}`);
      const j = await r.json();
      if (r.ok && j?.success) {
        const items: MarketItem[] = Array.isArray(j?.data?.items) ? j.data.items : [];
        const seen = new Set<string>();
        const unique = items.filter((it: any) => {
          const key = String(it?.code || it?.name || '').trim();
          if (!key || seen.has(key)) return false;
          seen.add(key); return true;
        });
        setMarketSnap(unique);
      }
    } finally { setMarketLoading(false); }
  }

  async function loadMarketStatus() {
    try {
      const r = await fetch('/api/innox/yf/markettime?regions=HK,US');
      const j = await r.json();
      if (r.ok && j?.success) {
        const hkMsg = j.data?.HK?.finance?.marketTimes?.[0]?.marketTime?.[0]?.message || '';
        const usMsg = j.data?.US?.finance?.marketTimes?.[0]?.marketTime?.[0]?.message || '';
        const hkRaw = j.data?.HK?.finance?.marketTimes?.[0]?.marketTime?.[0] || {};
        const usRaw = j.data?.US?.finance?.marketTimes?.[0]?.marketTime?.[0] || {};
        const parseOpen = (mt: any) => {
          const s = String(mt?.state || '').toUpperCase();
          return mt?.isOpen === true || s === 'REGULAR' || s === 'OPEN' || /開市|开市|交易中|OPEN/.test(String(mt?.message||''));
        };
        setMarketOpenHK(parseOpen(hkRaw));
        setMarketOpenUS(parseOpen(usRaw));
        setHKStatusMessage(hkMsg ? toHK(hkMsg) : '');
        setUSStatusMessage(usMsg ? toHK(usMsg) : '');
        const topParts: string[] = [];
        if (hkMsg) topParts.push(`港股｜${toHK(hkMsg)}`);
        if (usMsg) topParts.push(`美股｜${toHK(usMsg)}`);
        setStatusTopLine(topParts.join('、'));
        setStatusBottomLine('');
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const nowStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
        setStatusTime(nowStr);
      }
    } catch {}
  }

  async function loadRecStocks() {
    try {
      setRecLoading(true);
      const [hkResp, usResp] = await Promise.all([
        fetch('/api/innox/markets/recstock?market=hk'),
        fetch('/api/innox/markets/recstock?market=us'),
      ]);
      const [hk, us] = await Promise.all([hkResp.json(), usResp.json()]);
      if (hkResp.ok && hk?.success) setRecHK(hk.data.items || []);
      if (usResp.ok && us?.success) setRecUS(us.data.items || []);
    } catch {} finally { setRecLoading(false); }
  }

  async function refreshMarkets() {
    try {
      setMarketLoading(true);
      await Promise.all([loadMarkets(), loadMarketStatus(), loadRecStocks(), loadYFScreenerHK(), loadYFActivesHK()]);
    } finally {
      setMarketLoading(false);
    }
  }

  async function loadYFScreenerHK() {
    try {
      setYfLoading(true);
      const resp = await fetch('/api/innox/yf/screener/discover?count=5&lang=zh-Hant-HK&region=HK');
      const j = await resp.json();
      if (resp.ok && j?.success) {
        const sections = j.data?.finance?.result?.sections?.neo_investment_ideas?.screenersList || [];
        const pick = (name: string) => (sections.find((s: any) => s.canonicalName === name)?.records || []).map((r: any) => r.ticker as string);
        const quotesMap = j.data?.finance?.result?.quotes || {};
        const gainersTickers = pick('DAY_GAINERS_HK').slice(0, 5);
        const losersTickers = pick('DAY_LOSERS_HK').slice(0, 5);
        const activesTickers = (pick('MOST_ACTIVES_HK').length ? pick('MOST_ACTIVES_HK') : pick('MOST_ACTIVES')).slice(0, 5);
        setYfHK({
          gainers: gainersTickers,
          losers: losersTickers,
          actives: activesTickers,
        });
        const mapDetails = (arr: string[]) => arr.map(t => ({ symbol: t, ...(quotesMap?.[t] || {}) }));
        setYfHKDetail({
          gainers: mapDetails(gainersTickers),
          losers: mapDetails(losersTickers),
          actives: mapDetails(activesTickers),
        });
      }
    } catch {}
    finally { setYfLoading(false); }
  }

  async function loadYFActivesHK() {
    try {
      setYfActivesLoading(true);
      const resp = await fetch('/api/innox/yf/screener/predefined?scrIds=MOST_ACTIVES_HK&count=25&start=0&fields=ticker%2Csymbol%2ClongName%2CshortName%2CregularMarketPrice%2CregularMarketChange%2CregularMarketChangePercent%2CregularMarketVolume%2CaverageDailyVolume3Month%2CmarketCap%2CtrailingPE%2CfiftyTwoWeekRange&lang=zh-Hant-HK&region=HK');
      const j = await resp.json();
      if (resp.ok && j?.success) {
        const quotes = j.data?.finance?.result?.[0]?.quotes || [];
        setYfActivesHK(quotes.slice(0, 10));
      }
    } catch {}
    finally { setYfActivesLoading(false); }
  }

  async function loadNews(tag: '美股'|'港股'|'A股', rn: number = 100) {
    try {
      setNewsLoading(true);
      const r = await fetch(`/api/innox/news/express?tag=${encodeURIComponent(tag)}&rn=${encodeURIComponent(String(rn))}`);
      const j = await r.json();
      if (r.ok && j?.success) setNewsItems(j.data.items || []);
      setNewsShowCount(20);
    } finally { setNewsLoading(false); }
  }

  async function loadDashboardData() {
    try {
      setLoading(true);

      // 获取用户资料
      const userResponse = await getUserProfile();
      if (userResponse.success) {
        setUser(userResponse.data?.user);
      }

      // 获取仪表板数据
      const dashboardResponse = await getTradingDashboard();
      if (dashboardResponse.success) {
        setDashboardData(dashboardResponse.data);
      }

    } catch (error) {
      console.error('加载仪表板数据失败:', error);
      toast({
        title: '加载失败',
        description: '无法加载仪表板数据',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }

  async function loadChart(rangeKey: '1D'|'1W'|'1M'|'1Y'|'ALL', symbol: 'HSI'|'SPX' = 'HSI') {
    try {
      setChartLoading(true);
      const mapping: Record<string, { range: string; interval: string }> = {
        '1D': { range: '1d', interval: '5m' },
        '1W': { range: '5d', interval: '15m' },
        '1M': { range: '1mo', interval: '1d' },
        '1Y': { range: '1y', interval: '1wk' },
        'ALL': { range: 'max', interval: '1mo' },
      };
      const p = mapping[rangeKey] || mapping['1D'];
      // 目标：HSI 与 SPX 指数
      const isHSI = symbol === 'HSI';
      const yahooSymbol = isHSI ? '^HSI' : '^GSPC';
      const upstreamSymbol = isHSI ? 'hsi' : 'spx';
      const isOpen = isHSI ? marketOpenHK : marketOpenUS;
      // 若市场开盘，则 1D 使用 1m 分辨率
      const interval = rangeKey === '1D' ? (isOpen ? '1m' : p.interval) : p.interval;

      // 优先使用 Yahoo 路由
      let series: { x: Date; y: number | number[] }[] | null = null;
      try {
        const resp = await fetchYahooChart({ symbol: yahooSymbol, range: p.range, interval, lang: 'zh-Hant-HK', region: isHSI ? 'HK' : 'US' });
        if (resp?.success) {
          const r0 = resp?.data?.chart?.result?.[0];
          const ts: number[] = r0?.timestamp || [];
          const q = r0?.indicators?.quote?.[0] || {};
          const open: number[] = q?.open || [];
          const high: number[] = q?.high || [];
          const low: number[] = q?.low || [];
          const close: number[] = q?.close || [];
          series = ts.map((t, i) => ({ x: new Date(t * 1000), y: [open[i], high[i], low[i], close[i]].every(v=>v!=null) ? [open[i], high[i], low[i], close[i]] : null })).filter((pt) => pt.y != null) as any;
        }
      } catch {}
      // 回退到自有 upstream 接口（更稳定）
      if (!series || series.length === 0) {
        const qs = new URLSearchParams({ symbol: upstreamSymbol, range: p.range, interval });
        const r = await fetch(`/api/innox/upstream/prices/range?${qs.toString()}`);
        const j = await r.json();
        if (r.ok && j?.success) {
          const candles: Array<{ time: number; open:number; high:number; low:number; close: number }>= j?.data?.candles || [];
          series = candles.map((c:any)=> ({ x: new Date((c.time || 0) * 1000), y: [c.open, c.high, c.low, c.close] })).filter((pt:any)=> pt.x.getTime() > 0);
        } else {
          series = [];
        }
      }
      const sliced = (series || []);
      setChartSeries([{ name: symbol, data: sliced }]);
      setChartOptions({
        chart: { id: 'price', toolbar: { show: false }, zoom: { enabled: false }, foreColor: '#A3ADC2' },
        grid: { strokeDashArray: 3, borderColor: '#1f2937' },
        xaxis: { type: 'datetime', labels: { datetimeUTC: false } },
        yaxis: { tooltip: { enabled: true } },
        plotOptions: { candlestick: { colors: { upward: '#22c55e', downward: '#ef4444' } } },
        theme: { mode: 'dark' },
      });
      setChartRange(rangeKey);
    } catch (e) {
      console.error('loadChart error', e);
    } finally {
      setChartLoading(false);
    }
  }

  const handleLogout = async () => {
    try {
      await logout();
      clearAuthToken();
      window.location.href = '/auth/sign-in';
    } catch (error) {
      console.error('登出失败:', error);
    }
  };

  if (loading) {
    return (
      <Flex minH="100vh" align="center" justify="center">
        <Text>{t('innox/dashboard:loading')}</Text>
      </Flex>
    );
  }

  return (
    <Box minH="100vh" bg={pageBg}>
      {/* 本页顶栏已移除，避免重复显示全局顶栏 */}

      {/* 主要内容（default风格） */}
      <Box pl={{ base: 2, md: 3, xl: 1 }} pr={{ base: 2, md: 3, xl: 1 }} py={{ base: 2, md: 2, xl: 1 }} maxW={{ base: '100%', xl: '100%', '2xl': '100%' }} mx="auto">
        <Flex direction={{ base: 'column', xl: 'row' }}>
          <Flex direction="column" flex="1" gap={{ base: 2, md: 3 }}>
            {/* A2：市場快照（置於圖表上方） */}
            <Card {...cardProps}>
              <CardHeader>
                <HStack spacing={3} align="center">
                  <Box w="6px" h="16px" bg={brandColor} borderRadius="full" />
                  <Heading size="md">{t('innox/dashboard:markets.snapshot')}</Heading>
                </HStack>
              </CardHeader>
              <CardBody>
                {marketLoading ? (
                  <Text color={textColor}>{t('innox/dashboard:loading')}</Text>
                ) : marketSnap.length === 0 ? (
                  <Text color={textColor}>暂无数据</Text>
                ) : (
                  <Grid templateColumns={{ base: 'repeat(1, minmax(0,1fr))', sm: 'repeat(2, minmax(0,1fr))', md: 'repeat(3, minmax(0,1fr))', lg: 'repeat(3, minmax(0,1fr))', xl: 'repeat(3, minmax(0,1fr))' }} gap={{ base: 4, md: 6, xl: 8 }} alignItems="stretch" justifyItems="stretch" w="full">
                    {marketSnap.slice(0, 6).map((m) => (
                      <Flex
                        key={m.code || m.name}
                        direction="column"
                        p={{ base: 4, md: 5 }}
                        borderWidth="1px"
                        borderRadius="xl"
                        bg={snapshotItemBg}
                        borderColor={borderColor}
                        boxShadow="md"
                        transition="all 0.2s ease"
                        _hover={{ boxShadow: { base: 'md', md: 'lg' }, transform: { base: 'none', md: 'translateY(-2px)' } }}
                        h="132px"
                        overflow="hidden"
                        minW={0}
                        maxW="100%"
                      >
                        <HStack justify="space-between" align="start">
                          <HStack spacing={3}>
                            {m.logo ? (
                              <img
                                src={m.logo}
                                alt="logo"
                                width={18}
                                height={18}
                                referrerPolicy="no-referrer"
                                decoding="async"
                                loading="lazy"
                                style={{ display: 'block', width: 18, height: 18, objectFit: 'contain' }}
                                onError={(e: any) => { try { e.currentTarget.style.display = 'none'; } catch {} }}
                              />
                            ) : null}
                            <VStack spacing={0} align="start">
                              <Text fontWeight="semibold" color={textColor}>{toHK(m.name || '')}</Text>
                              <Text fontSize="xs" color={snapshotSubtleColor}>{m.code}</Text>
                            </VStack>
                          </HStack>
                          <Badge borderRadius="full" px={2} colorScheme={m.status === 'up' ? 'green' : m.status === 'down' ? 'red' : 'gray'}>
                            {toHK(m.ratio)}
                          </Badge>
                        </HStack>
                        <HStack mt={3} justify="space-between">
                          <Text fontSize="xl" fontWeight="bold" color={textColor}>{m.lastPrice}</Text>
                          <Text fontWeight="medium" color={m.status === 'up' ? 'green.500' : m.status === 'down' ? 'red.500' : snapshotSubtleColor}>
                            {toHK(m.increase)}
                          </Text>
                        </HStack>
                      </Flex>
                    ))}
                  </Grid>
                )}
                {/* 底部工具條：市場狀態與地區切換 */}
                <Box mt={4} pt={3} borderTopWidth="1px" borderColor={borderColor}>
                  <Flex justify="space-between" align={{ base: 'flex-start', md: 'center' }} direction={{ base: 'column', md: 'row' }} gap={{ base: 2, md: 0 }}>
                    <VStack align="start" spacing={1} w="full">
                      {(() => {
                        const parts: string[] = [];
                        if (hkStatusMessage) parts.push(`港股：${hkStatusMessage}`);
                        if (usStatusMessage) parts.push(`美股：${usStatusMessage}`);
                        const line = parts.join(' ｜ ');
                        return line ? <Text fontSize="sm" color={textColor}>{line}</Text> : null;
                      })()}
                      <Text fontSize="xs" color={snapshotSubtleColor}>{labelUpdatedAt}{statusTime ? `：${statusTime}` : ''}{marketLoading ? ` · ${t('innox/dashboard:markets.updating')}` : ''}</Text>
                    </VStack>
                    <HStack spacing={2} align="center">
                      <Button size="xs" variant={bannerMarket==='america'?'solid':'outline'} colorScheme="brand" onClick={()=>{setBannerMarket('america'); loadMarkets('america');}}>
                        {t('innox/dashboard:markets.region.america')}
                      </Button>
                      <Button size="xs" variant={bannerMarket==='asia'?'solid':'outline'} colorScheme="brand" onClick={()=>{setBannerMarket('asia'); loadMarkets('asia');}}>
                        {t('innox/dashboard:markets.region.asia')}
                      </Button>
                      {(() => {
                        const AnyIconButton: any = require('@chakra-ui/react').IconButton;
                        return (
                          <AnyIconButton
                            aria-label={t('innox/dashboard:refresh') as string}
                            icon={<MdRefresh />}
                            size="xs"
                            variant="ghost"
                            colorScheme="gray"
                            isDisabled={marketLoading}
                            onClick={() => !marketLoading && refreshMarkets()}
                          />
                        );
                      })()}
                    </HStack>
                  </Flex>
                </Box>
              </CardBody>
            </Card>
            {/* A1：指数K线卡片 */}
            <Card {...cardProps}>
              <CardHeader>
                <HStack justify="space-between" align="flex-start">
                  <VStack align="start" spacing={1}>
                    <HStack spacing={3}>
                      <Box w="6px" h="16px" bg={brandColor} borderRadius="full" />
                      <Heading size="md">{chartSymbol === 'HSI' ? labelHSIName : labelSPXName}</Heading>
                    </HStack>
                    {(() => {
                      const ds = (chartSeries?.[0]?.data || []).map((p:any) => ({ x: p.x, y: Array.isArray(p.y) ? Number(p.y?.[3]) : Number(p.y) })).filter((p:any)=> isFinite(p.y));
                      const last = ds.length ? ds[ds.length-1].y : null;
                      const first = ds.length ? ds[0].y : null;
                      const pct = (last!=null && first) ? ((last-first)/Math.max(1e-9, first))*100 : null;
                      return (
                        <HStack spacing={2} display={last!=null? 'flex':'none'}>
                          <Text fontSize="4xl" fontWeight="800" color={textColor} lineHeight="1">{last?.toFixed(2)}</Text>
                          {pct!=null ? (
                            <Badge colorScheme={pct>=0? 'green':'red'} borderRadius="full" px={2}>{(pct>=0? '+':'') + pct.toFixed(2)}%</Badge>
                          ) : null}
                        </HStack>
                      );
                    })()}
                  </VStack>
                  <HStack spacing={1} align="center">
                    {/* 开盘/收盘状态 */}
                    {(() => {
                      const isOpen = chartSymbol === 'HSI' ? marketOpenHK : marketOpenUS;
                      return <Badge colorScheme={isOpen? 'green':'gray'} borderRadius="full" px={3}>{isOpen? labelOpen : labelClose}</Badge>;
                    })()}
                    {(['1D','1W','1M','1Y','ALL'] as const).map((r) => (
                      <Button key={r} size="xs" variant={chartRange===r? 'solid':'outline'} colorScheme="brand" borderRadius="full" onClick={() => loadChart(r)}>
                        {r}
                      </Button>
                    ))}
                    <HStack spacing={1} ml={2}>
                      <Button size="xs" variant={chartSymbol==='HSI'?'solid':'outline'} colorScheme="brand" borderRadius="full" onClick={()=> setChartSymbol('HSI')}>HSI</Button>
                      <Button size="xs" variant={chartSymbol==='SPX'?'solid':'outline'} colorScheme="brand" borderRadius="full" onClick={()=> setChartSymbol('SPX')}>SPX</Button>
                    </HStack>
                  </HStack>
                </HStack>
              </CardHeader>
              <CardBody>
                <Box h={{ base: '300px', md: '420px', xl: '520px' }} bg={bgColor} borderRadius="md" p={2} borderWidth="1px" borderColor={borderColor}>
                  {chartLoading ? (
                    <Flex h="100%" align="center" justify="center"><Text color={textColor}>{t('innox/dashboard:loading')}</Text></Flex>
                  ) : chartSeries.length === 0 ? (
                    <Flex h="100%" align="center" justify="center"><Text color={textColor}>{labelNoData}</Text></Flex>
                  ) : (
                    (() => {
                      const ds = (chartSeries?.[0]?.data || []).map((p:any) => ({ x: p.x, y: Array.isArray(p.y) ? Number(p.y?.[3]) : Number(p.y) })).filter((p:any)=> isFinite(p.y));
                      const lineSeries = [{ name: chartSymbol, data: ds }];
                      const lineOptions = {
                        chart: { id: 'index-line', toolbar: { show: false }, zoom: { enabled: false }, background: 'transparent' },
                        dataLabels: { enabled: false },
                        stroke: { curve: 'smooth', width: 3 },
                        colors: ['var(--chakra-colors-brand-500)'],
                        fill: { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0, stops: [0, 90, 100] } },
                        grid: { borderColor: chartGridColor, strokeDashArray: 3, padding: { left: 8, right: 8 } },
                        xaxis: { type: 'datetime', labels: { datetimeUTC: false, style: { colors: chartAxisColor } }, axisBorder: { show: false }, axisTicks: { show: false } },
                        yaxis: { tickAmount: 5, labels: { style: { colors: chartAxisColor }, formatter: (v:number)=> Number(v).toLocaleString(undefined,{maximumFractionDigits:2}) } },
                        markers: { size: 0, hover: { sizeOffset: 3 } },
                        tooltip: { theme: chartThemeMode, x: { format: 'yyyy-MM-dd HH:mm' } },
                        theme: { mode: chartThemeMode },
                      };
                      return <LineAreaChart chartData={lineSeries} chartOptions={lineOptions} />;
                    })()
                  )}
                </Box>
                {/* 统计区块已移除 */}
              </CardBody>
            </Card>

            {/* A3：default 的信息区块 A */}
            <Grid mt={{ base: 4, md: 6 }} gridTemplateColumns={{ base: '1fr' }} gap={{ base: 4, md: 6 }}>
              <GridItem>
                {/* 热门推荐（使用现有 recHK/recUS 数据） */}
                <Card {...cardProps}>
            <CardHeader>
              <HStack justify="space-between" align="center">
                      <HStack spacing={3}><Box w="6px" h="16px" bg={brandColor} borderRadius="full" /><Heading size="md">{t('innox/dashboard:recommend.title')}</Heading></HStack>
                <span>
                  <Icon as={MdRefresh} cursor={recLoading? 'not-allowed':'pointer'} onClick={() => !recLoading && loadRecStocks()} color={recLoading? 'gray.400':'gray.600'} title={t('innox/dashboard:recommend.refresh') as string} />
                </span>
              </HStack>
            </CardHeader>
            <CardBody>
              <VStack align="stretch" spacing={3}>
                <HStack>
                  <Button size="xs" variant={recTab==='hk'?'solid':'outline'} colorScheme="brand" onClick={()=> setRecTab('hk')}>{t('innox/dashboard:recommend.hk')}</Button>
                  <Button size="xs" variant={recTab==='us'?'solid':'outline'} colorScheme="brand" onClick={()=> setRecTab('us')}>{t('innox/dashboard:recommend.us')}</Button>
                </HStack>
                {recLoading && (recTab==='hk'?recHK.length===0:recUS.length===0) ? <Text color="gray.500">{t('innox/dashboard:recommend.loading')}</Text> : null}
                {!recLoading && (recTab==='hk'?recHK.length===0:recUS.length===0) ? (
                  <Text color="gray.500">{t('innox/dashboard:recommend.empty', { defaultValue: '暫無推薦' })}</Text>
                ) : null}
                {(recTab==='hk'?recHK:recUS).slice(0,5).map((s:any) => (
                  <Grid key={`${recTab}-${s.code}`} templateColumns={{ base: 'minmax(0,1fr) 72px 96px 96px' }} alignItems="center" gap={3} p={3} borderWidth="1px" borderRadius="md" bg="gray.50" w="100%">
                    <HStack minW={0} spacing={2}>
                      {s.logo ? (
                        <img
                          src={s.logo}
                          alt="logo"
                          width={18}
                          height={18}
                          referrerPolicy="no-referrer"
                          decoding="async"
                          loading="lazy"
                          style={{ display: 'block', width: 18, height: 18, objectFit: 'contain' }}
                          onError={(e: any) => { try { e.currentTarget.style.display = 'none'; } catch {} }}
                        />
                      ) : null}
                      <Text fontWeight="semibold" noOfLines={1} minW={0}>{toHK(s.name || '')}</Text>
                    </HStack>
                    <Badge justifySelf="center" variant="subtle">{s.code}</Badge>
                    <Text fontWeight="semibold" textAlign="right">{s.price}</Text>
                    <Badge justifySelf="end" colorScheme={String(s.ratio||'').startsWith('+')? 'green' : String(s.ratio||'').startsWith('-')? 'red':'gray'}>{toHK(s.ratio||'')}</Badge>
                  </Grid>
                ))}
              </VStack>
            </CardBody>
          </Card>
              </GridItem>
            </Grid>

            {/* A4：YF 三列排行区块已移除 */}
          </Flex>

          {/* 分隔与右侧列 */}
          <VSeparator mx={{ base: 0, xl: '6px' }} display={{ base: 'none', lg: 'none', xl: 'flex' }} />
          <Flex direction="column" w={{ base: '100%', xl: '300px' }} flexShrink={0} gap={{ base: 2, md: 3 }} display={{ base: 'none', lg: 'none', xl: 'flex' }} position={{ base: 'static', xl: 'sticky' }} top={{ base: 'auto', xl: 0 }} alignSelf={{ base: 'stretch', xl: 'start' }}>
            {/* 迷你財經日曆 */}
            			{(() => {
				const AnyMini: any = require('../_components/EconomicCalendarMini').default;
				return <AnyMini size="full" />
			})()}
            {/* 7x24 快讯（沿用现有新闻数据） */}
            <Card {...cardProps}>
            <CardHeader>
              <HStack justify="space-between">
                  <HStack spacing={3}><Box w="6px" h="16px" bg={brandColor} borderRadius="full" /><Heading size="md">{t('innox/dashboard:news.title')}</Heading></HStack>
                <HStack>
                  {(['美股','港股','A股'] as const).map((tab) => (
                      <Button key={tab} size="xs" variant={newsTag===tab? 'solid':'outline'} colorScheme="brand" onClick={()=>{setNewsTag(tab); loadNews(tab, 100);}}>
                      {tab === '美股' ? t('innox/dashboard:news.tabs.us') : tab === '港股' ? t('innox/dashboard:news.tabs.hk') : t('innox/dashboard:news.tabs.cn')}
                    </Button>
                  ))}
                </HStack>
              </HStack>
            </CardHeader>
            <CardBody>
                {newsLoading ? (
                  <Text color={textColor}>{t('innox/dashboard:loading')}</Text>
                ) : newsItems.length === 0 ? (
                  <Text color={textColor}>{t('innox/dashboard:news.none')}</Text>
                ) : (
                  <Box maxH={{ base: '70vh', xl: 'calc(100dvh - 180px)' }} overflowY="auto" pr={1} sx={{ overscrollBehavior: 'contain' }}>
                    <VStack align="stretch" spacing={3}>
                      {newsItems.slice(0, 50).map((n, idx) => (
                        <Box key={idx} p={2} borderWidth="1px" borderRadius="md" bg="white">
                          <Text fontWeight="semibold">{toHK(n.title)}</Text>
                          <Text fontSize="sm" color={textColor} mt={1}>{toHK(n.text)}</Text>
                          <HStack mt={1} spacing={3}>
                            <Badge>{toHK(newsTag)}</Badge>
                            <Text fontSize="xs" color="gray.500">{new Date(n.time).toLocaleString()}</Text>
                          </HStack>
                        </Box>
                      ))}
                      <Button size="sm" variant="link" colorScheme="brand" onClick={openNews}>{t('innox/dashboard:news.viewMore', { defaultValue: '查看更多' })}</Button>
                    </VStack>
                  </Box>
                )}
              </CardBody>
            </Card>
          </Flex>
        </Flex>
      </Box>

      {/* 新闻 Modal */}
      <AnyModal
        isOpen={isNewsOpen}
        onClose={closeNews}
        size="xl"
        isCentered
        scrollBehavior="inside"
        blockScrollOnMount
        children={(
          <>
            <ModalOverlay />
            <ModalContent>
              <ModalHeader>{t('innox/dashboard:news.title')}</ModalHeader>
              <ModalCloseButton />
              <ModalBody>
             {newsLoading ? (
               <Text color="gray.500">{t('innox/dashboard:loading')}</Text>
             ) : newsItems.length === 0 ? (
                <Text color="gray.500">{t('innox/dashboard:news.none')}</Text>
              ) : (
                  <VStack align="stretch" spacing={3} maxH="70vh" overflowY="auto">
                    {newsItems.map((n, idx) => (
                      <Box key={idx} p={3} borderWidth="1px" borderRadius="md" bg="white">
                      <Text fontWeight="semibold">{toHK(n.title)}</Text>
                      <Text fontSize="sm" color="gray.600" mt={1}>{toHK(n.text)}</Text>
                      <HStack mt={1} spacing={3}>
                        <Badge>{toHK(newsTag)}</Badge>
                        <Text fontSize="xs" color="gray.500">{new Date(n.time).toLocaleString()}</Text>
                      </HStack>
                    </Box>
                  ))}
                </VStack>
              )}
              </ModalBody>
            </ModalContent>
          </>
        )}
      />

      {/* 財經日曆入口已移除 */}
    </Box>
  );
} 