"use client";

import { useEffect, useState, useMemo } from 'react';
import { Card, CardHeader, CardBody, Heading, HStack, Select, Spinner, Text, useColorModeValue, VStack } from '@chakra-ui/react';
import LineChart from '@/components/charts/LineChart';
import BarChart from '@/components/charts/BarChart';
import { useTranslation } from 'react-i18next';

export default function EquityAndDrawdown(props: { importId?: string }) {
  const { t } = useTranslation('innox/trading');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [data, setData] = useState<any>(null);
  const [symbol, setSymbol] = useState<string>('');

  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');

  async function load(sym?: string) {
    setLoading(true); setError(undefined);
    try {
      const res = await fetch('/api/innox/trading/aggregate/equity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: sym || undefined, importId: props.importId || undefined }) });
      const j = await res.json();
      if (!j?.success) throw new Error(j?.error || 'load failed');
      setData(j);
    } catch (e: any) { setError(String(e?.message || e)); } finally { setLoading(false); }
  }

  useEffect(()=>{ load(symbol || undefined); }, [symbol, props.importId]);

  const buildLine = (series: { label: string; value: number }[]) => ({ chartData: [{ name: 'Value', data: series.map(s=> s.value) }], chartOptions: { chart: { toolbar: { show: false } }, xaxis: { categories: series.map(s=> s.label) }, dataLabels: { enabled: false } } });
  const buildBar = (series: { label: string; value: number }[]) => ({ chartData: [{ name: 'Value', data: series.map(s=> s.value) }], chartOptions: { chart: { toolbar: { show: false } }, xaxis: { categories: series.map(s=> s.label) }, dataLabels: { enabled: false } } });

  return (
    <VStack align="stretch" spacing={4}>
      <HStack>
        <Text>{t('equity.symbol')}:</Text>
        <Select size="sm" value={symbol} onChange={(e)=> setSymbol(e.target.value)} width="160px">
          <option value="">{t('common.all')}</option>
        </Select>
      </HStack>

      {loading && <HStack><Spinner size="sm" /><Text>{t('common.loading')}</Text></HStack>}
      {error && <Text color="red.400">{error}</Text>}

      {!loading && !error && data && (
        <>
          <Card bg={cardBg} borderWidth="1px" borderColor={border}>
            <CardHeader><Heading size="sm">{t('charts.equityCurve')}</Heading></CardHeader>
            <CardBody>
              <LineChart chartData={buildLine(data.seriesEquity).chartData} chartOptions={buildLine(data.seriesEquity).chartOptions} />
            </CardBody>
          </Card>

          <Card bg={cardBg} borderWidth="1px" borderColor={border}>
            <CardHeader><Heading size="sm">{t('charts.drawdown')}</Heading></CardHeader>
            <CardBody>
              <LineChart chartData={buildLine(data.seriesDrawdown).chartData} chartOptions={buildLine(data.seriesDrawdown).chartOptions} />
            </CardBody>
          </Card>

          <Card bg={cardBg} borderWidth="1px" borderColor={border}>
            <CardHeader><Heading size="sm">{t('charts.winRateByMonth')}</Heading></CardHeader>
            <CardBody>
              <BarChart chartData={buildBar(data.seriesWinRateByMonth).chartData} chartOptions={buildBar(data.seriesWinRateByMonth).chartOptions} />
            </CardBody>
          </Card>
        </>
      )}
    </VStack>
  );
} 