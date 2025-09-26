"use client";

import { useEffect, useMemo, useState } from 'react';
import { Box, Card, CardBody, CardHeader, Heading, HStack, Select, Spinner, Table, Tbody, Td, Th, Thead, Tr, Text, useColorModeValue, VStack } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

export default function SymbolHeatmap() {
  const { t } = useTranslation('innox/trading');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [data, setData] = useState<any>(null);
  const [year, setYear] = useState<number | undefined>(undefined);

  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');

  async function load(y?: number) {
    setLoading(true); setError(undefined);
    try {
      const res = await fetch('/api/innox/trading/aggregate/symbols', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ year: y }) });
      const j = await res.json();
      if (!j?.success) throw new Error(j?.error || 'load failed');
      setData(j);
    } catch (e: any) { setError(String(e?.message || e)); } finally { setLoading(false); }
  }

  useEffect(()=>{ load(year); }, [year]);

  const symbols: string[] = useMemo(()=> data?.heatmap?.symbols || [], [data]);
  const months: string[] = useMemo(()=> data?.heatmap?.months || [], [data]);
  const monthlyMatrix: number[][] = useMemo(()=> data?.heatmap?.monthlyMatrix || [], [data]);
  const years: number[] = useMemo(()=> data?.heatmap?.years || [], [data]);
  const yearlyMatrix: number[][] = useMemo(()=> data?.heatmap?.yearlyMatrix || [], [data]);
  const hasMarket: boolean = useMemo(()=> (data?.groupsBySymbol || []).some((g: any)=> !!g?.market), [data]);

  function colorFor(v: number) { if (v > 0) return 'green.400'; if (v < 0) return 'red.400'; return 'gray.200'; }

  function normMonthKey(m: string) {
    const k = (m || '').slice(0,3).toLowerCase();
    const map: Record<string,string> = { jan:'Jan', feb:'Feb', mar:'Mar', apr:'Apr', may:'May', jun:'Jun', jul:'Jul', aug:'Aug', sep:'Sep', oct:'Oct', nov:'Nov', dec:'Dec' };
    return map[k] || m;
  }

  return (
    <VStack align="stretch" spacing={4}>
      <HStack justify="space-between">
        <HStack>
          <Text>{t('calendar.year')}:</Text>
          <Select size="sm" value={year ?? ''} onChange={(e)=> setYear(e.target.value ? Number(e.target.value) : undefined)} width="140px">
            <option value="">{t('common.all')}</option>
            {years.map((y)=> (<option key={y} value={y}>{y}</option>))}
          </Select>
        </HStack>
        <Text as="button" fontSize="sm" color="brand.500" onClick={()=> load(year)}>{t('innox/dashboard:refresh')}</Text>
      </HStack>

      {loading && <HStack><Spinner size="sm" /><Text>{t('common.loading')}</Text></HStack>}
      {error && <Text color="red.400">{error}</Text>}

      {!loading && !error && (
        <>
          <Card bg={cardBg} borderWidth="1px" borderColor={border}>
            <CardHeader><Heading size="sm">{t('heatmaps.monthly')}</Heading></CardHeader>
            <CardBody>
              <Box overflowX="auto">
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th>{t('heatmaps.symbolHeader')}</Th>
                      {months.map(m=> (<Th key={m}>{t(`calendar.months.${normMonthKey(m)}`)}</Th>))}
                    </Tr>
                  </Thead>
                  <Tbody>
                    {symbols.map((sym, i)=> (
                      <Tr key={sym}>
                        <Td fontWeight="bold">{sym}</Td>
                        {(monthlyMatrix[i] || []).map((v, j)=> (
                          <Td key={`${i}-${j}`} bg={colorFor(Number(v||0))} color={Number(v||0)===0?'gray.700':'white'}>{Number(v||0).toFixed(2)}</Td>
                        ))}
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </CardBody>
          </Card>

          <Card bg={cardBg} borderWidth="1px" borderColor={border}>
            <CardHeader><Heading size="sm">{t('heatmaps.yearly')}</Heading></CardHeader>
            <CardBody>
              <Box overflowX="auto">
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th>{t('heatmaps.symbolHeader')}</Th>
                      {(data?.heatmap?.years || []).map((y:number)=> (<Th key={y}>{y}</Th>))}
                    </Tr>
                  </Thead>
                  <Tbody>
                    {symbols.map((sym, i)=> (
                      <Tr key={sym}>
                        <Td fontWeight="bold">{sym}</Td>
                        {(yearlyMatrix[i] || []).map((v, j)=> (
                          <Td key={`${i}-${j}`} bg={colorFor(Number(v||0))} color={Number(v||0)===0?'gray.700':'white'}>{Number(v||0).toFixed(2)}</Td>
                        ))}
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </CardBody>
          </Card>

          <Card bg={cardBg} borderWidth="1px" borderColor={border}>
            <CardHeader><Heading size="sm">{t('heatmaps.top')}</Heading></CardHeader>
            <CardBody>
              <Table size="sm">
                <Thead>
                  <Tr>
                    <Th>{t('heatmaps.code')}</Th>
                    {hasMarket && <Th>{t('heatmaps.market')}</Th>}
                    <Th isNumeric>{t('recent.stats.totalTrades')}</Th>
                    <Th isNumeric>{t('recent.stats.winRate')}</Th>
                    <Th isNumeric>{t('recent.stats.pnl')}</Th>
                    <Th isNumeric>{t('recent.stats.largestWin')}</Th>
                    <Th isNumeric>{t('recent.stats.largestLoss')}</Th>
                    <Th isNumeric>{t('recent.stats.avgPerTrade')}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {(data?.groupsBySymbol || []).map((g:any)=> (
                    <Tr key={g.code}>
                      <Td>{g.code}</Td>
                      {hasMarket && <Td>{g.market || ''}</Td>}
                      <Td isNumeric>{g.trades}</Td>
                      <Td isNumeric>{(Number(g.winRate||0)*100).toFixed(1)}%</Td>
                      <Td isNumeric>{Number(g.pnl||0).toFixed(2)}</Td>
                      <Td isNumeric>{Number(g.maxWin||0).toFixed(2)}</Td>
                      <Td isNumeric>{Number(g.maxLoss||0).toFixed(2)}</Td>
                      <Td isNumeric>{Number(g.avgPnl||0).toFixed(2)}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </CardBody>
          </Card>
        </>
      )}
    </VStack>
  );
} 