"use client";

import React, { useMemo } from 'react';
import { Box, Grid, GridItem, Heading, HStack, Text, VStack, useColorModeValue, useBreakpointValue, Flex, Badge, Icon, Button, Input } from '@chakra-ui/react';
import LineChartJS from '@/components/chartsjs/LineChartJS';
import BarChartJS from '@/components/chartsjs/BarChartJS';
import PieChartJS from '@/components/chartsjs/PieChartJS';
import CircularProgress from '@/components/charts/CircularProgress';
import { analyzeStatement, fifoMatchTrades, type ConvertResponse } from '@/utils/trading/statement-analytics';
import { MdTrendingUp, MdTrendingDown, MdShowChart, MdPieChart, MdStackedBarChart } from 'react-icons/md';
import { useTranslation } from 'react-i18next';

function toSeries(values: Array<{ label: string; value: number }>, colors?: string[]) {
  return {
    chartData: [{ name: 'Value', data: values.map(v=> v.value) }],
    chartOptions: { 
      chart: { 
        toolbar: { show: false },
        background: 'transparent',
        dropShadow: {
          enabled: true,
          top: 5,
          left: 0,
          blur: 4,
          opacity: 0.1
        }
      }, 
      xaxis: { 
        categories: values.map(v=> v.label),
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } }
      }, 
      dataLabels: { enabled: false },
      grid: {
        strokeDashArray: 5,
        borderColor: 'rgba(163, 174, 208, 0.3)',
        yaxis: { lines: { show: true } },
        xaxis: { lines: { show: false } },
      },
      colors: colors || ['var(--chakra-colors-brand-500)'],
      tooltip: { theme: 'dark' },
      fill: {
        type: 'gradient',
        gradient: {
          type: 'vertical',
          shadeIntensity: 0.8,
          opacityFrom: 0.8,
          opacityTo: 0.2,
          colorStops: colors ? undefined : [
            [{ offset: 0, color: 'var(--chakra-colors-brand-500)', opacity: 0.8 }],
            [{ offset: 100, color: 'var(--chakra-colors-brand-300)', opacity: 0.2 }]
          ]
        }
      },
      stroke: { curve: 'smooth', width: 2 },
      plotOptions: { bar: { borderRadius: 5, columnWidth: '40px' } }
    },
  } as any;
}

function priceBucket(v: number): string {
  if (v < 5) return '$0-$5';
  if (v < 10) return '$5-$10';
  if (v < 25) return '$10-$25';
  if (v < 50) return '$25-$50';
  if (v < 100) return '$50-$100';
  return '$100+';
}

export default function ClassicDashboard(props: { rows: NonNullable<ConvertResponse['trades']>['rows']; importId?: string }) {
  const { t } = useTranslation('innox/trading');
  const bg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const cardShadow = useColorModeValue('0px 18px 40px rgba(112, 144, 176, 0.12)', 'none');
  const iconBg = useColorModeValue('secondaryGray.100', 'whiteAlpha.100');
  const iconColor = useColorModeValue('brand.500', 'white');
  const greenColor = useColorModeValue('green.500', 'green.300');
  const redColor = useColorModeValue('red.500', 'red.300');
  const statCardBg = useColorModeValue('linear-gradient(180deg, #F8FBFF 0%, #F2F6FF 100%)', 'linear-gradient(180deg, rgba(27,37,75,0.9) 0%, rgba(17,28,68,0.85) 100%)');
  // 预先定义所有可能在条件渲染中用到的颜色值
  const hoverBgLight = useColorModeValue('gray.100', 'whiteAlpha.100');
  const hoverBgBase = useColorModeValue('gray.50', 'whiteAlpha.50');
  const panelH = '260px';
  const panelHeaderH = '36px';

  // 斷點自適應：計算不同圖表的 x 軸抽樣步長
  const lineTickStep = useBreakpointValue({ base: 4, md: 3, lg: 2, xl: 1 }) || 1;
  const dayBarSample = useBreakpointValue({ base: 2, md: 2, lg: 1 }) || 1;
  const avgBarSample = useBreakpointValue({ base: 3, md: 3, lg: 1 }) || 1;

  const { stats, matches, seriesEquity, seriesDrawdown, dayCounts, avgTradePnlSeries, avgWin, avgLoss, profitFactor, streakWin, streakLoss, priceBuckets, symbolRanks, openPositions, avgDurationMin, totalTradeAmount, totalPnL, rowsNorm } = useMemo(()=>{
    const analysis = analyzeStatement({ trades: { rows: props.rows } } as any) as any;
    const matches = analysis.matches as any[];
    const rowsNorm = (analysis.rows as any[]) || (props.rows as any[]);

    // 计算总交易金额
    const totalTradeAmount = props.rows.reduce((sum, row) => sum + Math.abs(Number(row.amount || 0)), 0);
    
    // 计算总盈亏
    const totalPnL = matches.reduce((sum, match) => sum + match.pnl, 0);

    // 累计权益与回撤
    let equity = 0; let peak = 0;
    const seriesEquity: { label: string; value: number }[] = [];
    const seriesDrawdown: { label: string; value: number }[] = [];
    const sortedByClose = matches.slice().sort((a,b)=> +a.closeTime - +b.closeTime);
    for (const m of sortedByClose) {
      equity += m.pnl; peak = Math.max(peak, equity);
      const dd = equity - peak;
      const label = `${m.closeTime.getMonth()+1}/${m.closeTime.getDate()}`;
      seriesEquity.push({ label, value: Number(equity.toFixed(2)) });
      seriesDrawdown.push({ label, value: Number(dd.toFixed(2)) });
    }

    // 日交易量（按星期）
    const dayCountsMap = new Map<number, number>();
    for (const r of props.rows) {
      const d = new Date(r.datetime?.replace(/-/g,'/'));
      const idx = d.getDay(); // 0..6
      dayCountsMap.set(idx, (dayCountsMap.get(idx) || 0) + 1);
    }
    // 暫以索引排序，標籤在渲染前轉為 i18n
    const dayCounts = Array.from(dayCountsMap.entries())
      .sort((a,b)=> a[0]-b[0])
      .map(([idx, v])=> ({ label: String(idx), value: v }));

    // 平均交易 P&L（以配对笔序）
    const avgTradePnlSeries = matches.map((m, i)=> ({ label: String(i+1), value: Number(m.pnl.toFixed(2)) }));

    // 平均盈亏
    const avgWin = analysis.stats.averageWin;
    const avgLoss = Math.abs(analysis.stats.averageLoss);

    // 盈利因子
    const sumWin = matches.filter(m=> m.pnl>0).reduce((s,m)=> s+m.pnl, 0);
    const sumLossAbs = Math.abs(matches.filter(m=> m.pnl<0).reduce((s,m)=> s+m.pnl, 0));
    const profitFactor = sumLossAbs > 0 ? sumWin / sumLossAbs : (sumWin>0 ? Infinity : 0);

    // 连续胜负
    let maxW=0, maxL=0, curW=0, curL=0;
    for (const m of sortedByClose) {
      if (m.pnl > 0) { curW+=1; maxW=Math.max(maxW,curW); curL=0; } else if (m.pnl<0) { curL+=1; maxL=Math.max(maxL,curL); curW=0; } else { curW=0; curL=0; }
    }

    // 价格分布（按开仓价）
    const pb = new Map<string, number>();
    for (const m of matches) {
      const b = priceBucket(m.openPrice);
      pb.set(b, (pb.get(b)||0) + m.pnl);
    }
    const priceBuckets = ['$0-$5','$5-$10','$10-$25','$25-$50','$50-$100','$100+'].map(k=> ({ label: k, value: Number((pb.get(k)||0).toFixed(2)) }));

    // 股票代码统计
    const sym = new Map<string, number>();
    for (const m of matches) sym.set(m.code, (sym.get(m.code)||0)+m.pnl);
    const symbolRanks = Array.from(sym.entries()).sort((a,b)=> Math.abs(b[1]) - Math.abs(a[1])).slice(0,10).map(([code, v])=> ({ code, value: Number(v.toFixed(2)) }));

    // 未平仓交易（FIFO 剩余）
    const grouped = new Map<string, any[]>();
    for (const r of props.rows.slice().sort((a,b)=> +new Date(a.datetime||a.settleDate) - +new Date(b.datetime||b.settleDate))) {
      const arr = grouped.get(r.code) || []; arr.push(r); grouped.set(r.code, arr);
    }
    const open: Array<{ time: string; name: string; qty: number; price: number; side: string }> = [];
    for (const [code, legs] of grouped) {
      const buys: any[] = [];
      for (const leg of legs) {
        const isBuy = String(leg?.side || '').toLowerCase().includes('buy') || String(leg?.side || '').includes('買') || String(leg?.side || '').includes('买');
        if (isBuy) { buys.push({ ...leg, remaining: Number(leg?.qty||0) }); continue; }
        let sellQty = Number(leg?.qty||0);
        while (sellQty>0 && buys.length) {
          const b = buys[0];
          const matched = Math.min(sellQty, Number(b.remaining||0));
          sellQty -= matched; b.remaining = Number(b.remaining||0) - matched; if (b.remaining<=0) buys.shift();
        }
      }
      for (const b of buys) if (Number(b.remaining||0) > 0) open.push({ time: String(b.datetime||b.settleDate||''), name: b.code || b.name || code, qty: Number(b.remaining||0), price: Number(b.price||0), side: String(b.side||'BUY') });
    }

    // 平均持仓时长（分钟）
    const avgDurationMin = matches.length ? matches.reduce((s,m)=> s + (m.durationMinutes||0), 0) / matches.length : 0;

    return { 
      stats: analysis.stats,
      matches,
      seriesEquity, 
      seriesDrawdown, 
      dayCounts, 
      avgTradePnlSeries, 
      avgWin, 
      avgLoss, 
      profitFactor, 
      streakWin: maxW, 
      streakLoss: maxL, 
      priceBuckets, 
      symbolRanks, 
      openPositions: open, 
      avgDurationMin, 
      totalTradeAmount,
      totalPnL,
      rowsNorm
    };
  }, [props.rows]);

  // 構建所有活躍日期（原始成交/已平倉任一出現即納入）
  const allDayKeys = useMemo(() => {
    const s = new Set<string>();
    (rowsNorm || []).forEach((r: any) => {
      const d = new Date(String(r.datetime || r.settleDate || '').replace(/-/g,'/'));
      if (Number.isFinite(+d)) s.add(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
    });
    (matches || []).forEach((m: any) => {
      const d = new Date(m.closeTime);
      if (Number.isFinite(+d)) s.add(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
    });
    return Array.from(s.values()).sort((a,b)=> a.localeCompare(b));
  }, [rowsNorm, matches]);

  // 平均P&L：只保留“日均”（覆蓋所有活躍日期，無成交以 0 補；基於原始成交，買賣都計入）
  const dailyAvgSeries = useMemo(() => {
    const map = new Map<string, { sum: number; cnt: number }>();
    for (const r of (rowsNorm || [])) {
      const d = new Date(String(r.datetime || r.settleDate || '').replace(/-/g,'/'));
      if (!Number.isFinite(+d)) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const pnl = Number(r.delta || 0) - Number(r.subtotal || 0); // 買為負、賣為正，扣除手續費
      const rec = map.get(key) || { sum: 0, cnt: 0 };
      rec.sum += pnl; rec.cnt += 1; map.set(key, rec);
    }
    return allDayKeys.map((k) => {
      const v = map.get(k) || { sum: 0, cnt: 1 };
      let label = k.slice(5).replace('-', '/');
      try { const d = new Date(`${k}T00:00:00`); label = d.toLocaleString('en-US', { month: 'short', day: 'numeric' }); } catch {}
      return { label, value: Number((v.sum / (v.cnt || 1)).toFixed(2)) };
    });
  }, [rowsNorm, allDayKeys]);

  // 日級彙總：每日總P&L（基於原始成交）
  const dailySumSeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of (rowsNorm || [])) {
      const d = new Date(String(r.datetime || r.settleDate || '').replace(/-/g,'/'));
      if (!Number.isFinite(+d)) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const pnl = Number(r.delta || 0) - Number(r.subtotal || 0);
      map.set(key, (map.get(key) || 0) + pnl);
    }
    return allDayKeys.map((k) => {
      const v = map.get(k) || 0;
      let label = k.slice(5).replace('-', '/');
      try { const d = new Date(`${k}T00:00:00`); label = d.toLocaleString('en-US', { month: 'short', day: 'numeric' }); } catch {}
      return { label, value: Number(v.toFixed(2)) };
    });
  }, [rowsNorm, allDayKeys]);

  // 日級累計權益（基於原始成交每日淨現金流的累計）
  const dailyEquitySeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of (rowsNorm || [])) {
      const d = new Date(String(r.datetime || r.settleDate || '').replace(/-/g,'/'));
      if (!Number.isFinite(+d)) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const pnl = Number(r.delta || 0) - Number(r.subtotal || 0);
      map.set(key, (map.get(key) || 0) + pnl);
    }
    let acc = 0;
    return allDayKeys.map((k) => {
      const v = map.get(k) || 0; acc += v;
      let label = k.slice(5).replace('-', '/');
      try { const d = new Date(`${k}T00:00:00`); label = d.toLocaleString('en-US', { month: 'short', day: 'numeric' }); } catch {}
      return { label, value: Number(acc.toFixed(2)) };
    });
  }, [rowsNorm, allDayKeys]);

  // 日級買/賣分拆：基於原始成交，買/賣分別累加（delta - subtotal）
  const dailyBuySellSeries = useMemo(() => {
    const buyMap = new Map<string, number>();
    const sellMap = new Map<string, number>();
    for (const r of (rowsNorm || [])) {
      const d = new Date(String(r.datetime || r.settleDate || '').replace(/-/g,'/'));
      if (!Number.isFinite(+d)) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const pnl = Number(r.delta || 0) - Number(r.subtotal || 0);
      const sideStr = String(r.side || '');
      const isBuy = /buy|買|买/i.test(sideStr) || (!sideStr && pnl < 0);
      if (isBuy) buyMap.set(key, (buyMap.get(key) || 0) + pnl);
      else sellMap.set(key, (sellMap.get(key) || 0) + pnl);
    }
    const labels = allDayKeys.map((k) => {
      try { const d = new Date(`${k}T00:00:00`); return d.toLocaleString('en-US', { month: 'short', day: 'numeric' }); } catch { return k.slice(5).replace('-', '/'); }
    });
    const buy = allDayKeys.map((k)=> Number((buyMap.get(k) || 0).toFixed(2)));
    const sell = allDayKeys.map((k)=> Number((sellMap.get(k) || 0).toFixed(2)));
    return { labels, buy, sell };
  }, [rowsNorm, allDayKeys]);

  // 格式化日期显示
  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr.replace(/-/g, '/'));
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <VStack align="stretch" spacing={6}>
      {/* 顶部KPI卡片 */}
      <Grid templateColumns={{ base: '1fr', md: 'repeat(4, 1fr)' }} gap={4}>
        <StatsCard 
          title={t('dashboard.totalTradeAmount', '總交易額')} 
          value={`$${Math.abs(totalTradeAmount || 0).toFixed(2)}`}
          icon={MdShowChart}
          change={totalPnL > 0 ? `+$${totalPnL.toFixed(2)}` : `-$${Math.abs(totalPnL).toFixed(2)}`}
          increase={totalPnL > 0}
        />
        <StatsCard 
          title={t('dashboard.totalTrades', '總交易數')} 
          value={stats.totalTrades} 
          icon={MdStackedBarChart}
          change={`${t('dashboard.winRate', '勝率')} ${(stats.winRate * 100).toFixed(0)}%`}
          increase={stats.winRate > 0.5}
        />
        <StatsCard 
          title={t('dashboard.totalFees', '總手續費')} 
          value={`$${(stats.totalFees || 0).toFixed(2)}`} 
          icon={MdPieChart}
        />
        <StatsCard 
          title={t('dashboard.avgHoldingDays', '平均持倉時間')} 
          value={t('units.days', { count: Math.max(1, Math.round((avgDurationMin/1440))) })} 
          icon={MdShowChart}
        />
      </Grid>

      {/* 第一行：累计盈亏、胜率、日交易量 */}
      <Grid templateColumns={{ base: '1fr', md: '1fr 1fr 1fr' }} gap={4}>
        <ChartCard title={t('dashboard.cumPnL', '累計盈虧')} icon={MdTrendingUp} height="220px">
          <LineChartJS labels={seriesEquity.map(s=> s.label)} datasets={[{ label: 'Equity', data: seriesEquity.map(s=> s.value), borderColor: useColorModeValue('#5E72E4','#5E72E4') }]} height={220} tickStep={lineTickStep} xLabelSuffix="" />
        </ChartCard>

        <Box 
          bg={bg} 
          borderRadius="20px" 
          boxShadow={cardShadow}
          p="20px"
          display="flex" 
          alignItems="center" 
          justifyContent="center"
        >
          <VStack spacing={3}>
            <Flex 
              align="center" 
              justify="center" 
              borderRadius="50%" 
              bg={iconBg} 
              w="56px" 
              h="56px"
            >
              <Icon as={MdPieChart} color={iconColor} w="28px" h="28px" />
            </Flex>
            <Heading size="md" color={textColor}>{t('dashboard.winRate', '勝率')}</Heading>
            <Box w="160px">
              <CircularProgress 
                title={t('dashboard.winRate', '勝率')} 
                percentage={Math.round((stats.winRate||0)*100)} 
              />
            </Box>
          </VStack>
        </Box>

        <ChartCard title={t('dashboard.dailyTrades', '日交易量')} icon={MdStackedBarChart} height="220px">
          <BarChartJS labels={dayCounts.map(d=> {
            const idx = Number(d.label);
            const keys = ['Su','Mo','Tu','We','Th','Fr','Sa'];
            const def = ['日','一','二','三','四','五','六'][idx];
            const v = t(`calendar.weekdaysFull.${keys[idx]}`, def ? { defaultValue: `週${def}` } : {} as any);
            return typeof v === 'string' ? v : String(v as any);
          })} values={dayCounts.map(d=> d.value)} height={220} sampleEvery={dayBarSample} />
        </ChartCard>
      </Grid>

      {/* 第二行：累计回撤、平均交易P&L */}
      <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={4}>
        <ChartCard title={t('dashboard.cumDrawdown', '累計回撤')} icon={MdTrendingDown} height="220px">
          <LineChartJS labels={seriesDrawdown.map(s=> s.label)} datasets={[{ label: 'DD', data: seriesDrawdown.map(s=> s.value), borderColor: '#FF5757', backgroundColor: 'rgba(255,87,87,0.15)' }]} height={220} tickStep={lineTickStep} />
        </ChartCard>

        <ChartCard title={t('dashboard.avgTradePnl', '平均交易P&L')} icon={MdShowChart} height="260px">
          <VStack align="stretch" spacing={3}>
            <BarChartJS labels={dailyAvgSeries.map(s=> s.label)} values={dailyAvgSeries.map(s=> s.value)} height={220} sampleEvery={1} />
          </VStack>
        </ChartCard>
      </Grid>

      {/* 第四行：每日買/賣分拆P&L */}
      <Grid templateColumns={{ base: '1fr', md: '1fr' }} gap={4}>
        <ChartCard title={t('dashboard.buySellSplit', '每日買/賣分拆P&L')} icon={MdShowChart} height="220px">
          <LineChartJS
            labels={dailyBuySellSeries.labels}
            datasets={[
              { label: 'Buy(淨現金流)', data: dailyBuySellSeries.buy, borderColor: '#01B574', backgroundColor: 'rgba(1,181,116,0.12)' },
              { label: 'Sell(淨現金流)', data: dailyBuySellSeries.sell, borderColor: '#FF5757', backgroundColor: 'rgba(255,87,87,0.12)' }
            ]}
            height={220}
            tickStep={lineTickStep}
          />
        </ChartCard>
      </Grid>

      {/* 第三行：平均盈利/亏损、盈利因子 与 KPI */}
      <Grid templateColumns={{ base: '1fr', md: '1fr 1fr 1fr 1fr' }} gap={4} alignItems="stretch">
        <Box bg={bg} borderRadius="20px" boxShadow={cardShadow} p="20px" h={panelH}>
          <Flex justify="space-between" align="center" mb={4}>
            <Heading size="sm">{t('dashboard.avgWinLoss', '平均盈利 vs 虧損')}</Heading>
            <Flex align="center" justify="center" borderRadius="50%" bg={iconBg} w="36px" h="36px">
              <Icon as={MdPieChart} color={iconColor} w="20px" h="20px" />
            </Flex>
          </Flex>
          <Box h="160px" mt={2}>
            {(() => {
              const w = Number.isFinite(avgWin) ? Math.max(0, Math.abs(avgWin)) : 0;
              const l = Number.isFinite(avgLoss) ? Math.max(0, Math.abs(avgLoss)) : 0;
              return <PieChartJS values={[w,l]} labels={['平均盈利','平均虧損']} height={160} />;
            })()}
          </Box>
        </Box>

        <Box bg={bg} borderRadius="20px" boxShadow={cardShadow} p="20px" display="flex" flexDir="column" alignItems="center" justifyContent="flex-start" h={panelH}>
          <Box mt={panelHeaderH} display="flex" flexDir="column" alignItems="center">
            <Flex align="center" justify="center" borderRadius="50%" bg={iconBg} w="56px" h="56px" mb={3}>
              <Icon as={MdTrendingUp} color={iconColor} w="28px" h="28px" />
            </Flex>
            <Heading size="sm" mb={2}>{t('dashboard.profitFactor', '盈利因子')}</Heading>
            <Text fontSize="3xl" fontWeight="bold" color={greenColor}>{Number(profitFactor).toFixed(2)}</Text>
            <Text fontSize="sm" color="secondaryGray.600" mt={1}>{t('dashboard.pfDesc', '總盈利 / 總虧損')}</Text>
          </Box>
        </Box>

        <Box bg={bg} borderRadius="20px" boxShadow={cardShadow} p="20px" textAlign="center" h={panelH} display="flex" flexDir="column" alignItems="center" justifyContent="flex-start">
          <Box mt={panelHeaderH} display="flex" flexDir="column" alignItems="center">
            <Flex align="center" justify="center" borderRadius="50%" bg={iconBg} w="56px" h="56px" mx="auto" mb={3}>
              <Icon as={MdTrendingUp} color={greenColor} w="28px" h="28px" />
            </Flex>
            <Heading size="lg" color={textColor} mb={2}>{streakWin || 0}</Heading>
            <Text fontSize="sm" color="secondaryGray.600">{t('dashboard.maxStreakWin', '最大連續贏利')}</Text>
          </Box>
        </Box>

        <Box bg={bg} borderRadius="20px" boxShadow={cardShadow} p="20px" textAlign="center" h={panelH} display="flex" flexDir="column" alignItems="center" justifyContent="flex-start">
          <Box mt={panelHeaderH} display="flex" flexDir="column" alignItems="center">
            <Flex align="center" justify="center" borderRadius="50%" bg={iconBg} w="56px" h="56px" mx="auto" mb={3}>
              <Icon as={MdTrendingDown} color={redColor} w="28px" h="28px" />
            </Flex>
            <Heading size="lg" color={textColor} mb={2}>{streakLoss || 0}</Heading>
            <Text fontSize="sm" color="secondaryGray.600">{t('dashboard.maxStreakLoss', '最大連續失敗')}</Text>
          </Box>
        </Box>
      </Grid>

      {/* 底部：按星期、价格、代码统计 */}
      <Grid templateColumns={{ base: '1fr', md: 'repeat(3, 1fr)' }} gap={4}>
        <StatList 
          title={t('dashboard.byWeek', '按星期統計')} 
          items={dayCounts.map(d=> ({ label: (()=>{ const idx=Number(d.label); const keys=['Su','Mo','Tu','We','Th','Fr','Sa']; const def=['日','一','二','三','四','五','六'][idx]; const v=t(`calendar.weekdaysFull.${keys[idx]}`, def ? { defaultValue: `週${def}` } : {} as any); return typeof v==='string'? v : String(v as any); })(), value: d.value }))} 
          icon={MdStackedBarChart}
        />
        <StatList 
          title={t('dashboard.byPrice', '按價格統計')} 
          items={priceBuckets.map(p=> ({ label: p.label, value: p.value }))} 
          icon={MdPieChart}
        />
        <StatList 
          title={t('dashboard.bySymbol', '按股票代碼統計')} 
          items={symbolRanks.map(s=> ({ label: s.code, value: s.value }))} 
          icon={MdShowChart}
        />
      </Grid>

      {/* 交易明細（已平倉） */}
      <TradeTable rows={matches} />

      {/* 原始成交明細（全部） */}
      <RawTradeTable rows={rowsNorm} />

      {/* 未平仓 */}
      <Box bg={bg} borderRadius="20px" boxShadow={cardShadow}>
        <Flex p="20px" align="center" justify="space-between">
          <Heading size="sm">{t('dashboard.openPositions', '未平倉交易')}</Heading>
          <Badge colorScheme="blue" borderRadius="full" px={3} py={1}>{openPositions.length}</Badge>
        </Flex>
        <Box px="20px" pb="20px">
          <VStack align="stretch" spacing={2}>
            {openPositions.map((o, idx)=> (
              <HStack 
                key={`${o.time}-${o.name}-${idx}`} 
                justify="space-between" 
                bg={hoverBgBase}
                borderWidth="1px" 
                borderColor={border} 
                p="12px" 
                borderRadius="12px"
                transition="all 0.3s"
                _hover={{ bg: hoverBgLight }}
              >
                <Text fontSize="sm" w="140px" fontWeight="500">{formatDate(o.time)}</Text>
                <Text fontSize="sm" flex={1} fontWeight="500">{o.name}</Text>
                <Text fontSize="sm" w="60px" textAlign="right" fontWeight="500">{o.qty}</Text>
                <Text fontSize="sm" w="80px" textAlign="right" fontWeight="500">${o.price.toFixed(2)}</Text>
                <Text fontSize="sm" w="80px" textAlign="right" fontWeight="500">-</Text>
                <Badge colorScheme={o.side.toLowerCase().includes('buy') ? "green" : "red"} w="60px" textAlign="center">
                  {o.side}
                </Badge>
              </HStack>
            ))}
            {!openPositions.length && (
              <Box py={4} textAlign="center">
                <Text fontSize="sm" color="secondaryGray.600">{t('dashboard.noOpenPositions', '暫無未平倉交易')}</Text>
              </Box>
            )}
          </VStack>
        </Box>
      </Box>
    </VStack>
  );
}

function StatsCard(props: { title: string; value: number | string; icon: any; change?: string; increase?: boolean }) {
  const { title, value, icon, change, increase } = props;
  const bg = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const iconBg = useColorModeValue('secondaryGray.100', 'whiteAlpha.100');
  const iconColor = useColorModeValue('brand.500', 'white');
  const greenColor = useColorModeValue('green.500', 'green.300');
  const redColor = useColorModeValue('red.500', 'red.300');
  const cardShadow = useColorModeValue('0px 18px 40px rgba(112, 144, 176, 0.12)', 'none');

  return (
    <Box bg={bg} borderRadius="20px" p="20px" boxShadow={cardShadow}>
      <Flex mb="5px" align="center" justify="space-between">
        <Text fontSize="sm" color="secondaryGray.600" fontWeight="500">{title}</Text>
        <Flex align="center" justify="center" borderRadius="50%" bg={iconBg} w="35px" h="35px">
          <Icon as={icon} color={iconColor} w="18px" h="18px" />
        </Flex>
      </Flex>
      <Heading size="lg" color={textColor} fontWeight="700" mb="4px">{value}</Heading>
      {change && (
        <Flex align="center">
          <Icon as={increase ? MdTrendingUp : MdTrendingDown} color={increase ? greenColor : redColor} me="2px" />
          <Text fontSize="sm" color={increase ? greenColor : redColor} fontWeight="500">
            {change}
          </Text>
        </Flex>
      )}
    </Box>
  );
}

function ChartCard(props: { title: string; icon: any; height?: number | string; children?: React.ReactNode }) {
  const { title, icon, height, children } = props;
  const bg = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const iconBg = useColorModeValue('secondaryGray.100', 'whiteAlpha.100');
  const iconColor = useColorModeValue('brand.500', 'white');
  const cardShadow = useColorModeValue('0px 18px 40px rgba(112, 144, 176, 0.12)', 'none');

  return (
    <Box bg={bg} borderRadius="20px" boxShadow={cardShadow} p="20px">
      <Flex justify="space-between" align="center" mb={4}>
        <Heading size="sm">{title}</Heading>
        <Flex align="center" justify="center" borderRadius="50%" bg={iconBg} w="36px" h="36px">
          <Icon as={icon} color={iconColor} w="20px" h="20px" />
        </Flex>
      </Flex>
      <Box h={typeof height === 'number' ? `${height}px` : (height || '220px')}>
        {children}
      </Box>
    </Box>
  );
}

function StatList(props: { title: string; items: Array<{ label: string; value: number }>; icon: any }) {
  const { title, items, icon } = props;
  const bg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const positive = useColorModeValue('green.500','green.300');
  const negative = useColorModeValue('red.500','red.300');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const iconBg = useColorModeValue('secondaryGray.100', 'whiteAlpha.100');
  const iconColor = useColorModeValue('brand.500', 'white');
  const cardShadow = useColorModeValue('0px 18px 40px rgba(112, 144, 176, 0.12)', 'none');
  const rowHoverBg = useColorModeValue('gray.50', 'whiteAlpha.50');
  
  return (
    <Box bg={bg} borderRadius="20px" boxShadow={cardShadow}>
      <Flex p="20px" align="center" justify="space-between">
        <Heading size="sm">{title}</Heading>
        <Flex align="center" justify="center" borderRadius="50%" bg={iconBg} w="36px" h="36px">
          <Icon as={icon} color={iconColor} w="20px" h="20px" />
        </Flex>
      </Flex>
      <VStack align="stretch" spacing={0}>
        {items.map((it, idx)=> (
          <HStack 
            key={`${title}-${idx}`} 
            justify="space-between" 
            px="20px" 
            py="12px" 
            borderTopWidth={idx===0? '0':'1px'} 
            borderColor={border}
            transition="all 0.3s"
            _hover={{ bg: rowHoverBg }}
          >
            <Text fontSize="sm" fontWeight="500">{it.label}</Text>
            {typeof it.value === 'number' && !Number.isNaN(it.value) ? (
              <Text 
                fontSize="sm" 
                fontWeight="600" 
                color={it.value >= 0 ? positive : negative}
              >
                ${Math.abs(it.value).toFixed(2)}
              </Text>
            ) : (
              <Text fontSize="sm" fontWeight="600" color={textColor}>{it.value}</Text>
            )}
          </HStack>
        ))}
      </VStack>
    </Box>
  );
}

function matchesAvgDurationMinutes(matches: ReturnType<typeof fifoMatchTrades>) {
  if (!matches.length) return 0;
  const total = matches.reduce((s,m)=> s + (m.durationMinutes||0), 0);
  return total / matches.length;
} 

function TradeTable(props: { rows: Array<{ code: string; openTime: Date; closeTime: Date; qty: number; openPrice: number; closePrice: number; fees: number; pnl: number; durationMinutes: number; closeSide?: 'Buy'|'Sell'; }> }) {
  const { rows } = props;
  const { t } = useTranslation('innox/trading');
  const bg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const positive = useColorModeValue('green.500','green.300');
  const negative = useColorModeValue('red.500','red.300');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const headColor = useColorModeValue('secondaryGray.600','secondaryGray.400');
  const sectionBg = useColorModeValue('gray.50','whiteAlpha.100');
  const rowHoverBg = useColorModeValue('gray.50','whiteAlpha.50');
  const groups = React.useMemo(() => {
    const map = new Map<string, typeof rows>();
    for (const r of rows.slice().sort((a,b)=> +a.closeTime - +b.closeTime)) {
      const d = `${r.closeTime.getFullYear()}-${String(r.closeTime.getMonth()+1).padStart(2,'0')}-${String(r.closeTime.getDate()).padStart(2,'0')}`;
      const arr = map.get(d) || [] as any;
      (arr as any).push(r); map.set(d, arr as any);
    }
    return Array.from(map.entries()).sort((a,b)=> a[0].localeCompare(b[0]));
  }, [rows]);
  return (
    <Box bg={bg} borderRadius="20px" boxShadow={useColorModeValue('0px 18px 40px rgba(112, 144, 176, 0.12)', 'none')}>
      		<Flex p="20px" align="center" justify="space-between" borderBottomWidth="1px" borderColor={border}>
			<HStack align="center" spacing={2}>
				<Box w="6px" h="14px" borderRadius="4px" bg={useColorModeValue('brand.500', 'brand.400')} />
				<Heading size="sm">{t('dashboard.closedTrades', '交易明細（已平倉）')}</Heading>
			</HStack>
			<Badge colorScheme="blue" borderRadius="full" px={3} py={1}>{rows.length}</Badge>
		</Flex>
      <Box>
        {groups.map(([day, list]) => (
          <Box key={day}>
            <Box px="20px" py="10px" bg={sectionBg} borderTopWidth="1px" borderColor={border}>
              <Text fontSize="sm" color={headColor}>{new Date(`${day}T00:00:00`).toLocaleString('en-US', { month: 'short', day: 'numeric' })}</Text>
            </Box>
            <VStack align="stretch" spacing={0}>
              <HStack px="20px" py="10px" borderTopWidth="1px" borderColor={border}>
                <Text w="160px" fontSize="xs" color={headColor}>{t('dashboard.time', '時間')}</Text>
                <Text flex={1} fontSize="xs" color={headColor}>{t('dashboard.symbol', '代碼')}</Text>
                <Text w="80px" textAlign="right" fontSize="xs" color={headColor}>{t('dashboard.qty', '數量')}</Text>
                <Text w="90px" textAlign="right" fontSize="xs" color={headColor}>{t('dashboard.price', '價格')}</Text>
                <Text w="90px" textAlign="right" fontSize="xs" color={headColor}>P&L</Text>
                <Text w="70px" textAlign="center" fontSize="xs" color={headColor}>{t('dashboard.side', '類型')}</Text>
              </HStack>
              {list.map((r, idx) => (
                <HStack key={`${day}-${idx}`} px="20px" py="12px" borderTopWidth="1px" borderColor={border} _hover={{ bg: rowHoverBg }}>
                  <Text w="160px" fontSize="sm" color={textColor}>{`${String(r.closeTime.getMonth()+1).padStart(2,'0')}/${String(r.closeTime.getDate()).padStart(2,'0')} ${String(r.closeTime.getHours()).padStart(2,'0')}:${String(r.closeTime.getMinutes()).padStart(2,'0')}:${String(r.closeTime.getSeconds()).padStart(2,'0')}`}</Text>
                  <Text flex={1} fontSize="sm" fontWeight="500">{r.code}</Text>
                  <Text w="80px" fontSize="sm" textAlign="right">{r.qty}</Text>
                  <Text w="90px" fontSize="sm" textAlign="right">${r.closePrice.toFixed(2)}</Text>
                  <Text w="90px" fontSize="sm" textAlign="right" fontWeight="600" color={r.pnl>=0?positive:negative}>{r.pnl>=0?`$${r.pnl.toFixed(2)}`:`-$${Math.abs(r.pnl).toFixed(2)}`}</Text>
                  <Badge w="70px" textAlign="center" colorScheme={r.closeSide==='Buy'?'green':'red'}>{r.closeSide || '-'}</Badge>
                </HStack>
              ))}
            </VStack>
          </Box>
        ))}
        {!rows.length && (
          <Box py={4} textAlign="center"><Text fontSize="sm" color={headColor}>{t('common.noData', '暫無數據')}</Text></Box>
        )}
      </Box>
    </Box>
  );
}

function RawTradeTable(props: { rows: Array<any> }) {
  const { rows } = props;
  const { t } = useTranslation('innox/trading');
  const bg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const subText = useColorModeValue('secondaryGray.600','secondaryGray.400');
  const positive = useColorModeValue('green.500','green.300');
  const negative = useColorModeValue('red.500','red.300');
  const sectionBg = useColorModeValue('gray.50','whiteAlpha.100');
  const rowHoverBg = useColorModeValue('gray.50','whiteAlpha.50');
  const list = React.useMemo(() => {
    const normalized = (rows || []).map((r: any) => ({
      time: new Date((r.datetime || r.settleDate || '').toString().replace(/-/g, '/')),
      code: r.code || r.name || r.symbol,
      qty: Number(r.qty || 0),
      price: Number(r.price || 0),
      side: String(r.side || ''),
      fee: Number(r.subtotal || 0),
      delta: Number(r.delta || 0),
    })).sort((a,b)=> +a.time - +b.time);
    const groups = new Map<string, any[]>();
    for (const it of normalized) {
      const key = `${it.time.getFullYear()}-${String(it.time.getMonth()+1).padStart(2,'0')}-${String(it.time.getDate()).padStart(2,'0')}`;
      const arr = groups.get(key) || []; arr.push(it); groups.set(key, arr);
    }
    return Array.from(groups.entries()).sort((a,b)=> a[0].localeCompare(b[0]));
  }, [rows]);
  return (
    <Box bg={bg} borderRadius="20px" boxShadow={useColorModeValue('0px 18px 40px rgba(112, 144, 176, 0.12)', 'none')}>
      		<Flex p="20px" align="center" justify="space-between" borderBottomWidth="1px" borderColor={border}>
			<HStack align="center" spacing={2}>
				<Box w="6px" h="14px" borderRadius="4px" bg={useColorModeValue('brand.500', 'brand.400')} />
				<Heading size="sm">{t('dashboard.rawTrades', '原始成交明細（全部）')}</Heading>
			</HStack>
		</Flex>
      <Box>
        {list.map(([day, arr]) => (
          <Box key={day}>
            <Box px="20px" py="10px" bg={sectionBg} borderTopWidth="1px" borderColor={border}>
              <Text fontSize="sm" color={subText}>{new Date(`${day}T00:00:00`).toLocaleString('en-US', { month: 'short', day: 'numeric' })}</Text>
            </Box>
            <VStack align="stretch" spacing={0}>
              <HStack px="20px" py="10px" borderTopWidth="1px" borderColor={border}>
                <Text w="160px" fontSize="xs" color={subText}>{t('dashboard.time', '時間')}</Text>
                <Text flex={1} fontSize="xs" color={subText}>{t('dashboard.symbol', '代碼')}</Text>
                <Text w="80px" textAlign="right" fontSize="xs" color={subText}>{t('dashboard.qty', '數量')}</Text>
                <Text w="90px" textAlign="right" fontSize="xs" color={subText}>{t('dashboard.price', '價格')}</Text>
                <Text w="90px" textAlign="right" fontSize="xs" color={subText}>{t('dashboard.cashFlow', '現金流')}</Text>
                <Text w="70px" textAlign="center" fontSize="xs" color={subText}>{t('dashboard.side', '方向')}</Text>
              </HStack>
              {arr.map((r, idx) => (
                <HStack key={`${day}-raw-${idx}`} px="20px" py="12px" borderTopWidth="1px" borderColor={border} _hover={{ bg: rowHoverBg }}>
                  <Text w="160px" fontSize="sm" color={textColor}>{`${String(r.time.getMonth()+1).padStart(2,'0')}/${String(r.time.getDate()).padStart(2,'0')} ${String(r.time.getHours()).padStart(2,'0')}:${String(r.time.getMinutes()).padStart(2,'0')}:${String(r.time.getSeconds()).padStart(2,'0')}`}</Text>
                  <Text flex={1} fontSize="sm" fontWeight="500">{r.code}</Text>
                  <Text w="80px" fontSize="sm" textAlign="right">{r.qty}</Text>
                  <Text w="90px" fontSize="sm" textAlign="right">${r.price.toFixed(2)}</Text>
                  <Text w="90px" fontSize="sm" textAlign="right" fontWeight="600" color={r.delta>=0?positive:negative}>{r.delta>=0?`$${r.delta.toFixed(2)}`:`-$${Math.abs(r.delta).toFixed(2)}`}</Text>
                  <Badge w="70px" textAlign="center" colorScheme={/buy|買|买/i.test(r.side)?'green':'red'}>{/buy|買|买/i.test(r.side)?'BUY':'SELL'}</Badge>
                </HStack>
              ))}
            </VStack>
          </Box>
        ))}
      </Box>
    </Box>
  );
} 