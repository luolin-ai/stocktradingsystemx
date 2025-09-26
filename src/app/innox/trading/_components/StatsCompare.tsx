"use client";

import { Box, Grid, GridItem, HStack, Text, VStack, useColorModeValue } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

interface Series { label: string; value: number }

export default function StatsCompare(props: { agg: any; year?: string; monthIdx?: number }) {
  const { t } = useTranslation('innox/trading');
  const { agg, year, monthIdx } = props;
  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');

  const prefix = year ? `${year}-${(Number(monthIdx ?? 0)+1).toString().padStart(2,'0')}-` : '';
  let dailyPnl: Series[] = (agg?.seriesByDay || []).filter((s: Series)=> prefix ? String(s?.label || '').startsWith(prefix) : true);
  let dailyCount: Series[] = (agg?.seriesCountByDay || []).filter((s: Series)=> prefix ? String(s?.label || '').startsWith(prefix) : true);
  if (prefix && dailyPnl.length === 0 && dailyCount.length === 0) {
    dailyPnl = (agg?.seriesByDay || []).filter((s: Series)=> String(s?.label || '').startsWith(year ? `${year}-` : ''));
    dailyCount = (agg?.seriesCountByDay || []).filter((s: Series)=> String(s?.label || '').startsWith(year ? `${year}-` : ''));
  }

  const countMap = new Map<string, number>();
  for (const c of dailyCount) {
    const raw = String(c?.label || '');
    const parts = raw.split('-');
    const day = parts.length >= 3 ? parts[2] : raw;
    countMap.set(day, (countMap.get(day) || 0) + Number(c?.value || 0));
  }

  function sum(arr: number[]) { return arr.reduce((a,b)=> a + (isFinite(b)?b:0), 0); }

  const pnlByDay = dailyPnl.map(s => {
    const raw = String(s?.label || '');
    const parts = raw.split('-');
    const day = parts.length >= 3 ? parts[2] : raw;
    return { day, value: Number(s?.value || 0) };
  });
  const winDays = pnlByDay.filter(d => d.value > 0);
  const lossDays = pnlByDay.filter(d => d.value <= 0);

  function buildStats(days: { day: string; value: number }[]) {
    const totalPnl = sum(days.map(d=> d.value));
    const avgDailyPnl = days.length ? totalPnl / days.length : 0;
    const trades = sum(days.map(d=> countMap.get(d.day) || 0));
    const avgDailyTrades = days.length ? trades / days.length : 0;
    const maxDay = days.length ? Math.max(...days.map(d=> d.value)) : 0;
    const minDay = days.length ? Math.min(...days.map(d=> d.value)) : 0;
    return { totalPnl, avgDailyPnl, trades, avgDailyTrades, maxDay, minDay, dayCount: days.length };
  }

  const win = buildStats(winDays);
  const loss = buildStats(lossDays);

  function Row({ label, left, right }: { label: string; left: string; right: string }) {
    return (
      <HStack justify="space-between" py={1} borderTop={`1px solid ${border}`}>
        <Text color="gray.500" fontSize="sm">{label}</Text>
        <HStack spacing={8}>
          <Text>{left}</Text>
          <Text>{right}</Text>
        </HStack>
      </HStack>
    );
  }

  return (
    <Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="md" p={3}>
      <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)' }} gap={0}>
        <GridItem borderRight={{ base: 'none', md: `1px solid ${border}` }} p={2}>
          <HStack mb={2}>
            <Box boxSize="10px" borderRadius="full" bg="#3366CC" />
            <Text fontWeight="bold">{t('statsCompare.winDays')}</Text>
          </HStack>
          <VStack align="stretch" spacing={0}>
            <Row label={t('statsCompare.totalPnl')} left={win.totalPnl.toFixed(2)} right="" />
            <Row label={t('statsCompare.avgDailyPnl')} left={win.avgDailyPnl.toFixed(2)} right="" />
            <Row label={t('statsCompare.avgDailyTrades')} left={win.avgDailyTrades.toFixed(2)} right="" />
            <Row label={t('statsCompare.totalTrades')} left={String(win.trades)} right="" />
            <Row label={t('statsCompare.winDayCount')} left={String(win.dayCount)} right="" />
            <Row label={t('statsCompare.maxDayWin')} left={win.maxDay.toFixed(2)} right="" />
          </VStack>
        </GridItem>
        <GridItem p={2}>
          <HStack mb={2}>
            <Box boxSize="10px" borderRadius="full" bg="#EAB308" />
            <Text fontWeight="bold">{t('statsCompare.lossDays')}</Text>
          </HStack>
          <VStack align="stretch" spacing={0}>
            <Row label={t('statsCompare.totalPnl')} left="" right={loss.totalPnl.toFixed(2)} />
            <Row label={t('statsCompare.avgDailyPnl')} left="" right={loss.avgDailyPnl.toFixed(2)} />
            <Row label={t('statsCompare.avgDailyTrades')} left="" right={loss.avgDailyTrades.toFixed(2)} />
            <Row label={t('statsCompare.totalTrades')} left="" right={String(loss.trades)} />
            <Row label={t('statsCompare.lossDayCount')} left="" right={String(loss.dayCount)} />
            <Row label={t('statsCompare.maxDayLoss')} left="" right={loss.minDay.toFixed(2)} />
          </VStack>
        </GridItem>
      </Grid>
    </Box>
  );
} 