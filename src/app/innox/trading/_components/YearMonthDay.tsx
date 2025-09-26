"use client";

import { useEffect, useMemo, useState } from 'react';
import { Box, Button, ButtonGroup, Card, CardBody, CardHeader, Heading, HStack, Spinner, Text, useColorModeValue, VStack, Grid } from '@chakra-ui/react';
import BarChart from '@/components/charts/BarChart';
import LineChart from '@/components/charts/LineChart';
import StatsCompare from './StatsCompare';
import { useTranslation } from 'react-i18next';

interface Series { label: string; value: number }

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function YearMonthDay() {
  const { t } = useTranslation('innox/trading');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string|undefined>();
  const [agg, setAgg] = useState<any>(null);
  const [year, setYear] = useState<string>('');
  const [monthIdx, setMonthIdx] = useState<number>(new Date().getMonth());

  const chartBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError(undefined);
        const res = await fetch('/api/innox/trading/aggregate/trades', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
        const data = await res.json();
        if (!data?.success) throw new Error(data?.error || t('common.loadFailed', 'load failed'));
        setAgg(data);
        const ys: string[] = (data?.countsByYear || []).map((s: any)=> s.label);
        const latestYear = ys[ys.length-1] || String(new Date().getFullYear());
        setYear(latestYear);
        try {
          const months = (data?.countsByMonth?.[latestYear] || []) as Array<{ label: string; value: number }>;
          let lastIdx = -1;
          for (let i = months.length - 1; i >= 0; i--) {
            if (Number(months[i]?.value || 0) > 0) { lastIdx = i; break; }
          }
          if (lastIdx >= 0) setMonthIdx(lastIdx);
        } catch {}

      } catch (e: any) {
        setError(String(e?.message || e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const countsByYear: Series[] = useMemo(()=> agg?.countsByYear || [], [agg]);
  const pnlByYear: Series[] = useMemo(()=> agg?.pnlByYear || [], [agg]);
  const countsByMonth: Series[] = useMemo(()=> (year && agg?.countsByMonth?.[year]) ? agg.countsByMonth[year] : MONTHS.map(m=>({ label: m, value: 0 })), [agg, year]);
  const pnlByMonth: Series[] = useMemo(()=> (year && agg?.pnlByMonth?.[year]) ? agg.pnlByMonth[year] : MONTHS.map(m=>({ label: m, value: 0 })), [agg, year]);

  const dayCountSeries: Series[] = useMemo(()=>{
    if (!agg?.seriesCountByDay) return [];
    const prefix = `${year}-${(monthIdx+1).toString().padStart(2,'0')}-`;
    return (agg.seriesCountByDay as Series[])
      .filter((s)=> String(s?.label || '').startsWith(prefix))
      .map((s)=>{
        const raw = String(s?.label || '');
        const parts = raw.split('-');
        const d = parts.length >= 3 ? parts[2] : raw;
        return { label: d, value: Number(s?.value || 0) };
      });
  }, [agg, year, monthIdx]);

  const dayPnlSeries: Series[] = useMemo(()=>{
    if (!agg?.seriesByDay) return [];
    const prefix = `${year}-${(monthIdx+1).toString().padStart(2,'0')}-`;
    return (agg.seriesByDay as Series[])
      .filter((s)=> String(s?.label || '').startsWith(prefix))
      .map((s)=>{
        const raw = String(s?.label || '');
        const parts = raw.split('-');
        const d = parts.length >= 3 ? parts[2] : raw;
        return { label: d, value: Number(s?.value || 0) };
      });
  }, [agg, year, monthIdx]);

  // 本地化：将英文周/月缩写转换为全局翻译（calendar.months.*, calendar.weekdays.*）
  const i18nLabel = (label: string) => {
    const weekAlias: Record<string,string> = { Sun:'Su', Mon:'Mo', Tue:'Tu', Wed:'We', Thu:'Th', Fri:'Fr', Sat:'Sa' };
    if (weekAlias[label]) return t(`calendar.weekdays.${weekAlias[label]}`);
    if (MONTHS.includes(label)) return t(`calendar.months.${label}`);
    return label;
  };

  function buildBar(series: Series[]) {
    return {
      chartData: [{ name: 'Value', data: series.map(s => s.value) }],
      chartOptions: {
        chart: { toolbar: { show: false }, background: 'transparent' },
        xaxis: { categories: series.map(s => i18nLabel(s.label)), labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } }, axisBorder: { show: false }, axisTicks: { show: false } },
        yaxis: { show: false },
        grid: { borderColor: 'rgba(163,174,208,0.3)', strokeDashArray: 5, yaxis: { lines: { show: true, opacity: 0.5 } }, xaxis: { lines: { show: false } } },
        dataLabels: { enabled: false },
        colors: ['var(--chakra-colors-brand-500)'],
        fill: { type: 'gradient', gradient: { type: 'vertical', shadeIntensity: 1, opacityFrom: 0.9, opacityTo: 0.1, colorStops: [[{ offset: 0, color: 'var(--chakra-colors-brand-500)', opacity: 1 }, { offset: 100, color: '#ffffff', opacity: 0 }]] } },
        plotOptions: { bar: { borderRadius: 10, columnWidth: '24px' } },
      },
    } as any;
  }
  function buildLine(series: Series[]) {
    return {
      chartData: [{ name: 'Value', data: series.map(s => s.value) }],
      chartOptions: {
        chart: { toolbar: { show: false }, background: 'transparent' },
        xaxis: { categories: series.map(s => i18nLabel(s.label)), labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } }, axisBorder: { show: false }, axisTicks: { show: false } },
        yaxis: { labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } } },
        grid: { strokeDashArray: 5, yaxis: { lines: { show: true } }, xaxis: { lines: { show: true } } },
        stroke: { curve: 'smooth', width: 3.5 },
        markers: { size: 0 },
        dataLabels: { enabled: false },
        colors: ['var(--chakra-colors-brand-500)'],
        fill: { type: 'gradient', gradient: { type: 'vertical', shadeIntensity: 0.35, opacityFrom: 0.35, opacityTo: 0 } },
      },
    } as any;
  }

  if (loading) return <HStack><Spinner size="sm" /><Text>{t('common.loading')}</Text></HStack>;
  if (error) return <Text color="red.400">{error}</Text>;
  if (!agg) return <Text>{t('common.noData')}</Text>;

  return (
    <VStack align="stretch" spacing={4}>
      <StatsCompare agg={agg} year={year} monthIdx={monthIdx} />

      <Grid templateColumns={{ base: '1fr', lg: 'repeat(2, 1fr)' }} gap={4}>
        <Card bg={chartBg} borderWidth="1px" borderColor={border}>
          <CardHeader><Heading size="sm">{t('ymd.tradeDistYear')}</Heading></CardHeader>
          <CardBody><BarChart chartData={buildBar(countsByYear).chartData} chartOptions={buildBar(countsByYear).chartOptions} /></CardBody>
        </Card>
        <Card bg={chartBg} borderWidth="1px" borderColor={border}>
          <CardHeader><Heading size="sm">{t('ymd.perfYear')}</Heading></CardHeader>
          <CardBody><BarChart chartData={buildBar(pnlByYear).chartData} chartOptions={buildBar(pnlByYear).chartOptions} /></CardBody>
        </Card>
      </Grid>

      <HStack>
        <Text>{t('ymd.yearLabel')} {year}:</Text>
        <ButtonGroup isAttached size="sm" colorScheme="brand">
          {MONTHS.map((m, idx)=> (
            <Button key={m} variant={idx===monthIdx? 'solid':'outline'} onClick={()=> setMonthIdx(idx)}>{t(`calendar.months.${m}`)}</Button>
          ))}
        </ButtonGroup>
      </HStack>

      <Grid templateColumns={{ base: '1fr', lg: 'repeat(2, 1fr)' }} gap={4}>
        <Card bg={chartBg} borderWidth="1px" borderColor={border}>
          <CardHeader><Heading size="sm">{t('ymd.tradeDistMonth')}</Heading></CardHeader>
          <CardBody><BarChart chartData={buildBar(countsByMonth).chartData} chartOptions={buildBar(countsByMonth).chartOptions} /></CardBody>
        </Card>
        <Card bg={chartBg} borderWidth="1px" borderColor={border}>
          <CardHeader><Heading size="sm">{t('ymd.perfMonth')}</Heading></CardHeader>
          <CardBody><BarChart chartData={buildBar(pnlByMonth).chartData} chartOptions={buildBar(pnlByMonth).chartOptions} /></CardBody>
        </Card>
      </Grid>

      <Grid templateColumns={{ base: '1fr', lg: 'repeat(2, 1fr)' }} gap={4}>
        <Card bg={chartBg} borderWidth="1px" borderColor={border}>
          <CardHeader><Heading size="sm">{t('ymd.tradeDistDay')}</Heading></CardHeader>
          <CardBody><BarChart chartData={buildBar(dayCountSeries).chartData} chartOptions={buildBar(dayCountSeries).chartOptions} /></CardBody>
        </Card>
        <Card bg={chartBg} borderWidth="1px" borderColor={border}>
          <CardHeader><Heading size="sm">{t('ymd.perfDay')}</Heading></CardHeader>
          <CardBody><LineChart chartData={buildLine(dayPnlSeries).chartData} chartOptions={buildLine(dayPnlSeries).chartOptions} /></CardBody>
        </Card>
      </Grid>
    </VStack>
  );
} 