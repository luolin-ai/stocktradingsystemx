"use client";

import { useEffect, useMemo, useState } from 'react';
import { Box, Card, CardBody, CardHeader, Grid, GridItem, Heading, HStack, Select, Spinner, Text, Tooltip, useColorModeValue, VStack, Drawer as CDrawer, DrawerBody, DrawerContent, DrawerHeader, DrawerOverlay, Table, Thead, Tbody, Tr, Th, Td, Tabs as CTabs, TabList, TabPanels, Tab, TabPanel } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

interface Series { label: string; value: number }

function dayKeyOf(d: Date) { return `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`; }

export default function CalendarView() {
  const { t } = useTranslation('innox/trading');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [agg, setAgg] = useState<any>(null);
  const [year, setYear] = useState<string>('');
  const [monthIdx, setMonthIdx] = useState<number>(new Date().getMonth());

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailDate, setDetailDate] = useState<string>('');
  const [detail, setDetail] = useState<any>(null);

  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const zeroBg = useColorModeValue('gray.100', 'whiteAlpha.100');
  const weekdayColor = useColorModeValue('secondaryGray.600', 'whiteAlpha.700');
  const dayTextColor = useColorModeValue('secondaryGray.900', 'white');
  const dayHover = useColorModeValue({ transform: 'translateY(-1px)', boxShadow: 'sm' }, { transform: 'translateY(-1px)', boxShadow: 'md' });

  useEffect(() => {
    (async ()=>{
      try {
        setLoading(true); setError(undefined);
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
          for (let i = months.length - 1; i >= 0; i--) { if (Number(months[i]?.value || 0) > 0) { lastIdx = i; break; } }
          if (lastIdx >= 0) setMonthIdx(lastIdx);
        } catch {}
      } catch (e: any) { setError(String(e?.message || e)); } finally { setLoading(false); }
    })();
  }, []);

  const years = useMemo(()=> (agg?.countsByYear || []).map((s: any)=> s.label), [agg]);

  const dailyPnl = useMemo(()=> (agg?.seriesByDay || []) as Series[], [agg]);
  const dailyCount = useMemo(()=> (agg?.seriesCountByDay || []) as Series[], [agg]);

  const months = new Array(12).fill(0).map((_,i)=> i);

  function colorFor(v: number) { if (v > 0) return 'green.400'; if (v < 0) return 'red.400'; return zeroBg; }
  const dayBoxProps = { display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', borderWidth: '1px', borderColor: border, minH: '32px' } as const;

  function buildMonthDays(y: number, m: number) {
    const first = new Date(y, m, 1); const startWeekDay = first.getDay(); const daysInMonth = new Date(y, m+1, 0).getDate();
    const cells: Array<{ date: Date | null; key: string; pnl?: number; count?: number }> = [];
    for (let i = 0; i < startWeekDay; i++) cells.push({ date: null, key: `pad-${i}` });
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(y, m, d); const key = dayKeyOf(dt);
      const pnl = (dailyPnl.find(s=> s.label === key)?.value) ?? 0; const cnt = (dailyCount.find(s=> s.label === key)?.value) ?? 0;
      cells.push({ date: dt, key, pnl, count: cnt });
    }
    while (cells.length % 7 !== 0) cells.push({ date: null, key: `pad-tail-${cells.length}` });
    return cells;
  }

  async function openDetail(dateKey: string) {
    setDetailOpen(true); setDetailDate(dateKey); setDetail({ loading: true });
    try {
      const res = await fetch('/api/innox/trading/aggregate/day', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: dateKey }) });
      const data = await res.json();
      if (!data?.success) throw new Error(data?.error || t('common.loadFailed', 'load failed'));
      setDetail({ loading: false, ...data });
    } catch (e: any) { setDetail({ loading: false, error: String(e?.message || e) }); }
  }

  if (loading) return <HStack><Spinner size="sm" /><Text>{t('common.loading')}</Text></HStack>;
  if (error) return <Text color="red.400">{error}</Text>;
  if (!agg) return <Text>{t('common.noData')}</Text>;

  const yNum = Number(year || new Date().getFullYear());

  return (
    <VStack align="stretch" spacing={4}>
      <HStack>
        <Text>{t('calendar.year')}:</Text>
        <Select size="sm" value={year} onChange={(e)=> setYear(e.target.value)} width="120px">
          {years.map((y: string)=> (<option key={y} value={y}>{y}</option>))}
        </Select>
      </HStack>

      <Card bg={cardBg} borderWidth="1px" borderColor={border}>
        <CardHeader><Heading size="sm">{t('charts.calendarOverview')}</Heading></CardHeader>
        <CardBody>
          <Grid templateColumns={{ base: '1fr', lg: 'repeat(3, 1fr)' }} gap={4}>
            {months.map((m)=>{
              const cells = buildMonthDays(yNum, m);
              return (
                <GridItem key={`${year}-${m}`}>
                  <VStack align="stretch" spacing={2}>
                    <Heading size="xs">{new Date(2000, m, 1).toLocaleString(undefined, { month: 'long' })}</Heading>
                    <Grid templateColumns="repeat(7, 1fr)" gap={1}>
                      {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=> (
                        <Box key={d} textAlign="center" fontSize="10px" color={weekdayColor}>{t(`calendar.weekdays.${d}`)}</Box>
                      ))}
                      {cells.map((c)=> c.date ? (
                        <Tooltip key={c.key} label={`${c.key} | ${t('calendar.tooltip.trades')}: ${c.count || 0} | ${t('calendar.tooltip.pnl')}: ${Number(c.pnl||0).toFixed(2)}`} children={(
                          <Box
                            onClick={()=> openDetail(c.key)}
                            cursor="pointer"
                            fontSize="11px"
                            bg={colorFor(Number(c.pnl||0))}
                            color={Number(c.pnl||0)===0? dayTextColor : 'white'}
                            _hover={dayHover}
                            {...dayBoxProps}
                          >
                            {c.date.getDate()}
                          </Box>
                        )} />
                      ) : (<Box key={c.key} {...dayBoxProps} bg="transparent" />))}
                    </Grid>
                  </VStack>
                </GridItem>
              );
            })}
          </Grid>
        </CardBody>
      </Card>

      <Card bg={cardBg} borderWidth="1px" borderColor={border}>
        <CardHeader><Heading size="sm">{t('charts.calendarMonthDetail')}</Heading></CardHeader>
        <CardBody>
          <HStack>
            <Text>{year} - </Text>
            <Select size="sm" value={monthIdx} onChange={(e)=> setMonthIdx(Number(e.target.value))} width="140px">
              {Array.from({ length: 12 }, (_,i)=> i).map(i=> (
                <option key={i} value={i}>{new Date(2000, i, 1).toLocaleString(undefined, { month: 'long' })}</option>
              ))}
            </Select>
          </HStack>
          <Grid templateColumns="repeat(7, 1fr)" gap={1} mt={3}>
            {buildMonthDays(yNum, monthIdx).map((c)=> c.date ? (
              <Tooltip key={c.key} label={`${c.key} | ${t('calendar.tooltip.trades')}: ${c.count || 0} | ${t('calendar.tooltip.pnl')}: ${Number(c.pnl||0).toFixed(2)}`} children={(
                <Box onClick={()=> openDetail(c.key)} cursor="pointer" fontSize="12px" bg={colorFor(Number(c.pnl||0))} color={Number(c.pnl||0)===0? dayTextColor : 'white'} _hover={dayHover} {...dayBoxProps}>
                  {c.date.getDate()}
                </Box>
              )} />
            ) : (<Box key={c.key} {...dayBoxProps} bg="transparent" />))}
          </Grid>
        </CardBody>
      </Card>

      <CDrawer isOpen={detailOpen} placement="right" onClose={()=> setDetailOpen(false)} size="xl" children={(
        <>
          <DrawerOverlay />
          <DrawerContent>
            <DrawerHeader>{detailDate} {t('tabs.detail')}</DrawerHeader>
            <DrawerBody>
              {detail?.loading && <Text>{t('common.loading')}</Text>}
              {detail?.error && <Text color="red.400">{detail.error}</Text>}
              {!detail?.loading && !detail?.error && (
                <CTabs variant="enclosed" children={(
                  <>
                    <TabList>
                      <Tab>{t('import.drawer.overview')}</Tab>
                      <Tab>交易明细</Tab>
                      <Tab>分组统计</Tab>
                    </TabList>
                    <TabPanels>
                      <TabPanel>
                        <VStack align="stretch" spacing={2}>
                          <Text>{t('recent.stats.totalTrades')}: {detail?.count ?? 0}</Text>
                          <Text>{t('recent.stats.winRate')}: {detail?.analysis ? (detail.analysis.stats.winRate*100).toFixed(1) + '%' : '-'}</Text>
                          <Text>{t('recent.stats.pnl')}: {detail?.analysis ? detail.analysis.stats.pnlUSD.toFixed(2) : '-'}</Text>
                        </VStack>
                      </TabPanel>
                      <TabPanel>
                        <Table size="sm">
                          <Thead>
                            <Tr>
                              <Th>{t('import.table.time')}</Th>
                              <Th>{t('calendar.detail.direction')}</Th>
                              <Th>{t('calendar.detail.symbol')}</Th>
                              <Th>{t('calendar.detail.market')}</Th>
                              <Th isNumeric>{t('calendar.detail.qty')}</Th>
                              <Th isNumeric>{t('calendar.detail.price')}</Th>
                              <Th isNumeric>{t('calendar.detail.delta')}</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {(detail?.rows || []).map((r: any, idx: number) => (
                              <Tr key={idx}>
                                <Td>{r.datetime}</Td>
                                <Td>{r.side}</Td>
                                <Td>{r.code}</Td>
                                <Td>{r.market || '-'}</Td>
                                <Td isNumeric>{r.qty}</Td>
                                <Td isNumeric>{r.price}</Td>
                                <Td isNumeric>{typeof r.delta==='number' ? r.delta.toFixed(2) : '-'}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </TabPanel>
                      <TabPanel>
                        <VStack align="stretch" spacing={3}>
                          <Box>
                            <Heading size="xs" mb={2}>{t('calendar.detail.bySymbol')}</Heading>
                            <Table size="sm">
                              <Thead><Tr><Th>{t('calendar.detail.symbol')}</Th><Th isNumeric>{t('calendar.detail.trades')}</Th><Th isNumeric>{t('recent.stats.winRate')}</Th><Th isNumeric>{t('recent.stats.pnl')}</Th></Tr></Thead>
                              <Tbody>
                                {Object.entries((detail?.rows||[]).reduce((acc:any, r:any)=>{ const k=r.code||'-'; const pnl=Number(r.delta||0); const win=pnl>=0?1:0; if(!acc[k]) acc[k]={t:0,w:0,p:0}; acc[k].t++; acc[k].w+=win; acc[k].p+=pnl; return acc; }, {})).map(([k,v]:any)=> (
                                  <Tr key={k}><Td>{k}</Td><Td isNumeric>{v.t}</Td><Td isNumeric>{(v.w/v.t*100).toFixed(1)}%</Td><Td isNumeric>{v.p.toFixed(2)}</Td></Tr>
                                ))}
                              </Tbody>
                            </Table>
                          </Box>
                          <Box>
                            <Heading size="xs" mb={2}>{t('calendar.detail.byMarket')}</Heading>
                            <Table size="sm">
                              <Thead><Tr><Th>{t('calendar.detail.market')}</Th><Th isNumeric>{t('calendar.detail.trades')}</Th><Th isNumeric>{t('recent.stats.winRate')}</Th><Th isNumeric>{t('recent.stats.pnl')}</Th></Tr></Thead>
                              <Tbody>
                                {Object.entries((detail?.rows||[]).reduce((acc:any, r:any)=>{ const k=r.market||'-'; const pnl=Number(r.delta||0); const win=pnl>=0?1:0; if(!acc[k]) acc[k]={t:0,w:0,p:0}; acc[k].t++; acc[k].w+=win; acc[k].p+=pnl; return acc; }, {})).map(([k,v]:any)=> (
                                  <Tr key={k}><Td>{k}</Td><Td isNumeric>{v.t}</Td><Td isNumeric>{(v.w/v.t*100).toFixed(1)}%</Td><Td isNumeric>{v.p.toFixed(2)}</Td></Tr>
                                ))}
                              </Tbody>
                            </Table>
                          </Box>
                        </VStack>
                      </TabPanel>
                    </TabPanels>
                  </>
                )} />
              )}
            </DrawerBody>
          </DrawerContent>
        </>
      )} />
    </VStack>
  );
} 