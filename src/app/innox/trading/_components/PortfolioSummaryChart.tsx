"use client";

import { Card, CardBody, CardHeader, Heading } from '@chakra-ui/react';
import RangeBarChart from '@/components/charts/RangeBarChart';
import { useTranslation } from 'react-i18next';
import { useColorModeValue, Box } from '@chakra-ui/react';

function normalizeKey(raw: string) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  if (s.includes('股票') || s.includes('stock')) return 'stocksOptions';
  if (s.includes('現金') || s.includes('现金') || s.includes('cash')) return 'cashBalance';
  if (s.includes('資產') || s.includes('资产') || s.includes('net')) return 'netAssetValue';
  return '';
}

export default function PortfolioSummaryChart(props: { items?: Array<{ item: string; openingHKD?: number; closingHKD?: number }> }) {
  const { t } = useTranslation('innox/trading');
  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const items = props.items || [];
  if (!items.length) return null;

  const categories = items.map(i => {
    const key = normalizeKey(i.item);
    return key ? t(`portfolio.items.${key}`) : i.item;
  });
  const ranges = items.map(i => {
    const key = normalizeKey(i.item);
    const x = key ? t(`portfolio.items.${key}`) : i.item;
    return { x, y: [Number(i.openingHKD||0), Number(i.closingHKD||0)] };
  });

  const series = [{ name: t('portfolio.series'), data: ranges }];
  const options = {
    chart: { toolbar: { show: false }, background: 'transparent' },
    plotOptions: { bar: { horizontal: false, rangeBarGroupRows: true, borderRadius: 6, columnWidth: '40px' } },
    xaxis: { categories, labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } }, axisBorder: { show: false }, axisTicks: { show: false } },
    yaxis: { labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } } },
    grid: { borderColor: 'rgba(163, 174, 208, 0.3)', strokeDashArray: 5, yaxis: { lines: { show: true, opacity: 0.5 } }, xaxis: { lines: { show: false } } },
    colors: ['#6AD2FF'],
    dataLabels: { enabled: true, style: { colors: ['#2D3748'] }, formatter: (_: any, opts: any) => {
      const [o,c] = opts.w.config.series[opts.seriesIndex].data[opts.dataPointIndex].y; return (c-o).toFixed(2);
    } },
    tooltip: { theme: 'dark', y: { formatter: (val: any, opts: any) => {
      const [o,c] = opts.w.config.series[opts.seriesIndex].data[opts.dataPointIndex].y; return `${t('portfolio.open')} ${o.toFixed(2)} → ${t('portfolio.close')} ${c.toFixed(2)} (Δ ${(c-o).toFixed(2)})`;
    } } },
    legend: { show: false },
  } as any;
  return (
    <Card bg={cardBg} borderWidth="1px" borderColor={border}>
      <CardHeader>
        <Heading size="sm">{t('portfolio.title')}</Heading>
      </CardHeader>
      <CardBody>
        <Box w="100%" h={{ base: '260px', md: '280px' }}>
        <RangeBarChart chartData={series} chartOptions={options} />
        </Box>
      </CardBody>
    </Card>
  );
} 