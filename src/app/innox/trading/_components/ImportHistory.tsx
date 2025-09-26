"use client";

import { useEffect, useMemo, useState } from 'react';
import { Card, CardBody, CardHeader, Heading, Table, Thead, Tbody, Tr, Th, Td, Badge, Drawer as CDrawer, DrawerBody, DrawerContent, DrawerHeader, DrawerOverlay, useDisclosure, Box, Text, Tabs as CTabs, TabList, TabPanels, Tab, TabPanel } from '@chakra-ui/react';
import BarChart from '@/components/charts/BarChart';
import PieChart from '@/components/charts/PieChart';
import LineChart from '@/components/charts/LineChart';
import { analyzeStatement, type ConvertResponse } from '@/utils/trading/statement-analytics';
import { useTranslation } from 'react-i18next';

interface Item { importId: string; filename?: string; size?: number; createdAt: string; stats?: { pnlUSD: number; winRate: number; totalTrades: number } }

export default function ImportHistory() {
  const { t } = useTranslation('innox/trading');
  const [items, setItems] = useState<Item[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const { isOpen, onOpen, onClose } = useDisclosure();

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/innox/trading/import/history');
        const data = await res.json();
        if (data?.success) setItems(data.list || []);
      } catch {}
    })();
  }, []);

  const analysis = useMemo(()=> detail?.analysis || (detail?.payload ? analyzeStatement(detail.payload as ConvertResponse) : null), [detail]);

  async function openDetail(importId: string) {
    setDetail({ loading: true, importId });
    onOpen();
    try {
      const res = await fetch(`/api/innox/trading/import/${importId}`);
      const data = await res.json();
      if (data?.success) {
        setDetail(data.item);
      } else {
        setDetail({ error: data?.error || t('common.loadFailed'), importId });
      }
    } catch (e: any) {
      setDetail({ error: String(e?.message || e), importId });
    }
  }

  if (!items.length) return null;

  return (
    <Card>
      <CardHeader>
        <Heading size="sm">{t('import.explorer.title')}</Heading>
      </CardHeader>
      <CardBody>
        <Table size="sm" variant="simple">
          <Thead>
            <Tr>
              <Th>{t('import.table.time')}</Th>
              <Th>{t('import.table.file')}</Th>
              <Th isNumeric>{t('import.table.size')}</Th>
              <Th isNumeric>{t('import.table.trades')}</Th>
              <Th isNumeric>{t('import.table.winRate')}</Th>
              <Th isNumeric>{t('import.table.pnlUSD')}</Th>
            </Tr>
          </Thead>
          <Tbody>
            {items.map(it => (
              <Tr key={it.importId} _hover={{ bg: 'blackAlpha.50', cursor: 'pointer' }} onClick={()=>openDetail(it.importId)}>
                <Td>{new Date(it.createdAt).toLocaleString()}</Td>
                <Td>{it.filename || '-'}</Td>
                <Td isNumeric>{it.size ? (it.size/1024).toFixed(1) + ' ' + t('common.unit.kb', 'KB') : '-'}</Td>
                <Td isNumeric>{it.stats?.totalTrades ?? '-'}</Td>
                <Td isNumeric>{typeof it.stats?.winRate === 'number' ? (it.stats!.winRate * 100).toFixed(1) + t('common.unit.percent', '%') : '-'}</Td>
                <Td isNumeric>
                  <Badge colorScheme={(it.stats?.pnlUSD ?? 0) >= 0 ? 'green' : 'red'}>
                    {typeof it.stats?.pnlUSD === 'number' ? it.stats!.pnlUSD.toFixed(2) : '-'}
                  </Badge>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>

        <CDrawer isOpen={isOpen} placement="right" onClose={onClose} size="xl" children={(
          <>
            <DrawerOverlay />
            <DrawerContent>
              <DrawerHeader>{t('import.drawer.title')}: {detail?.filename || detail?.importId || ''}</DrawerHeader>
              <DrawerBody>
                {detail?.loading && <Text>{t('common.loading')}</Text>}
                {detail?.error && <Text color="red.400">{detail.error}</Text>}
                {!detail?.loading && !detail?.error && !analysis && !detail?.payload && (
                  <Text>{t('import.drawer.noStats')}</Text>
                )}
                {!detail?.loading && !detail?.error && (analysis || detail?.payload) && (
                  <CTabs variant="enclosed" children={(
                    <>
                      <TabList>
                        <Tab>{t('import.drawer.overview')}</Tab>
                        <Tab>{t('import.drawer.rawJson')}</Tab>
                      </TabList>
                      <TabPanels>
                        <TabPanel>
                          {analysis && (
                            <>
                              <Box mb={4}><Text fontSize="sm">{t('import.table.time')}: {detail?.createdAt ? new Date(detail.createdAt).toLocaleString() : '-'}</Text></Box>
                              <Box mb={4}>
                                <Text>{t('recent.stats.totalTrades')}: {analysis.stats.totalTrades}，{t('recent.stats.winRate')}: {(analysis.stats.winRate*100).toFixed(1)}{t('common.unit.percent', '%')}，{t('recent.stats.pnl')}(USD)：{analysis.stats.pnlUSD.toFixed(2)}</Text>
                              </Box>
                              <Box h="260px" mb={4}>
                                <BarChart
                                  chartData={[{ name: 'value', data: analysis.charts.byWeekday.distribution.map((d:any)=> d.value) }]}
                                  chartOptions={{
                                    chart: { toolbar: { show: false }, background: 'transparent' },
                                    xaxis: { categories: analysis.charts.byWeekday.distribution.map((d:any)=> d.label), labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } }, axisBorder: { show: false }, axisTicks: { show: false } },
                                    yaxis: { show: false },
                                    grid: { borderColor: 'rgba(163,174,208,0.3)', strokeDashArray: 5, yaxis: { lines: { show: true, opacity: 0.5 } }, xaxis: { lines: { show: false } } },
                                    dataLabels: { enabled: false },
                                    colors: ['var(--chakra-colors-brand-500)'],
                                    fill: { type: 'gradient', gradient: { type: 'vertical', shadeIntensity: 1, opacityFrom: 0.9, opacityTo: 0.1, colorStops: [[{ offset: 0, color: 'var(--chakra-colors-brand-500)', opacity: 1 }, { offset: 100, color: '#ffffff', opacity: 0 }]] } },
                                    plotOptions: { bar: { borderRadius: 10, columnWidth: '24px' } },
                                  }}
                                />
                              </Box>
                              <Box h="260px" mb={4}>
                                <LineChart
                                  chartData={[{ name: 'funds', data: (analysis.charts.fundsFlow?.series || []).map((d:any)=> d.value) }]}
                                  chartOptions={{
                                    chart: { toolbar: { show: false }, background: 'transparent' },
                                    xaxis: { categories: (analysis.charts.fundsFlow?.series || []).map((d:any)=> d.label), labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } }, axisBorder: { show: false }, axisTicks: { show: false } },
                                    yaxis: { labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } } },
                                    grid: { strokeDashArray: 5, yaxis: { lines: { show: true } }, xaxis: { lines: { show: true } } },
                                    stroke: { curve: 'smooth', width: 3.5 },
                                    markers: { size: 0 },
                                    dataLabels: { enabled: false },
                                    colors: ['var(--chakra-colors-brand-500)'],
                                    fill: { type: 'gradient', gradient: { type: 'vertical', shadeIntensity: 0.35, opacityFrom: 0.35, opacityTo: 0 } },
                                  }}
                                />
                              </Box>
                              <Box h="260px">
                                <PieChart
                                  chartData={(analysis.charts.assetsBreakdown?.series || []).map((d:any)=> d.value)}
                                  chartOptions={{
                                    labels: (analysis.charts.assetsBreakdown?.series || []).map((d:any)=> d.label),
                                    legend: { position: 'bottom' },
                                    theme: { mode: 'light' },
                                    colors: ['var(--chakra-colors-brand-500)', '#6AD2FF', '#E1E9F8', '#F6AD55', '#22C55E'],
                                    fill: { colors: ['var(--chakra-colors-brand-500)', '#6AD2FF', '#E1E9F8', '#F6AD55', '#22C55E'] },
                                    dataLabels: { enabled: true },
                                  }}
                                />
                              </Box>
                            </>
                          )}
                        </TabPanel>
                        <TabPanel>
                          <Box as="pre" fontSize="xs" whiteSpace="pre-wrap">{JSON.stringify(detail?.payload ?? {}, null, 2)}</Box>
                        </TabPanel>
                      </TabPanels>
                    </>
                  )} />
                )}
              </DrawerBody>
            </DrawerContent>
          </>
        )} />
      </CardBody>
    </Card>
  );
} 