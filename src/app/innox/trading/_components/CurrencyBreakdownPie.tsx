"use client";

import { Card, CardBody, CardHeader, Heading } from '@chakra-ui/react';
import PieChart from '@/components/charts/PieChart';
import { useTranslation } from 'react-i18next';
import { useColorModeValue, Box } from '@chakra-ui/react';

export default function CurrencyBreakdownPie(props: { totalsByCcy?: Record<string, number>; title?: string }) {
  const { t } = useTranslation('innox/trading');
  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const totals = props.totalsByCcy || {} as any;
  const entries = Object.entries(totals).filter(([k,v]) => typeof v === 'number' && isFinite(v));
  if (!entries.length) return null;
  const values = entries.map(([,v]) => Number(v));
  const labels = entries.map(([k]) => k);
  const total = values.reduce((a, b) => a + b, 0) || 1;

  const chartData = values;
  const chartOptions = {
    chart: { background: 'transparent' },
    labels,
    legend: { position: 'right', offsetY: 0, markers: { width: 10, height: 10, radius: 2 } },
    theme: { mode: 'light' },
    colors: ['var(--chakra-colors-brand-500)', '#6AD2FF', '#E1E9F8', '#F6AD55', '#22C55E'],
    fill: { colors: ['var(--chakra-colors-brand-500)', '#6AD2FF', '#E1E9F8', '#F6AD55', '#22C55E'] },
    stroke: { show: false },
    dataLabels: {
      enabled: true,
      formatter: (_percent: number, opts?: any) => {
        const idx = typeof opts?.seriesIndex === 'number' ? opts.seriesIndex : -1;
        const val = idx >= 0 ? values[idx] : 0;
        const pct = total ? (val / total) * 100 : 0;
        return `${val.toFixed(2)} (${pct.toFixed(1)}%)`;
      },
    },
    tooltip: {
      theme: 'dark',
      y: {
        formatter: (val: number, opts?: any) => {
          const idx = typeof opts?.seriesIndex === 'number' ? opts.seriesIndex : -1;
          const label = idx >= 0 ? labels[idx] : '';
          const pct = total ? (val / total) * 100 : 0;
          return `${label ? label + ': ' : ''}${val.toFixed(2)} (${pct.toFixed(1)}%)`;
        },
      },
    },
    responsive: [
      {
        breakpoint: 992,
        options: { legend: { position: 'bottom' } },
      },
    ],
  } as any;

  return (
    <Card bg={cardBg} borderWidth="1px" borderColor={border}>
      <CardHeader>
        <Heading size="sm">{props.title || t('currency.title')}</Heading>
      </CardHeader>
      <CardBody>
        <Box w="100%" h={{ base: '280px', md: '320px' }}>
          <PieChart chartData={chartData} chartOptions={chartOptions} />
        </Box>
      </CardBody>
    </Card>
  );
} 