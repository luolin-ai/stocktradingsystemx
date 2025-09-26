"use client";

import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, CardBody, CardHeader, Checkbox as CCheckbox, Heading, HStack, Input, Select, Table, Tbody, Td, Text, Th, Thead, Tr, VStack, Drawer as CDrawer, DrawerBody, DrawerContent, DrawerHeader, DrawerOverlay, Tabs as CTabs, TabList, TabPanels, Tab, TabPanel, Spinner, Box, useToast } from '@chakra-ui/react';
import { analyzeStatement, type ConvertResponse } from '@/utils/trading/statement-analytics';
import { useTranslation } from 'react-i18next';
import PaginationBar from './PaginationBar';

export default function ImportExplorer() {
  const { t } = useTranslation('innox/trading');
  const toast = useToast();
  const [q, setQ] = useState<string>('');
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const [sort, setSort] = useState<string>('createdAt');
  const [order, setOrder] = useState<string>('desc');
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);

  const [pnlMin, setPnlMin] = useState<string>('');
  const [pnlMax, setPnlMax] = useState<string>('');
  const [winRateMin, setWinRateMin] = useState<string>('');
  const [winRateMax, setWinRateMax] = useState<string>('');
  const [tradesMin, setTradesMin] = useState<string>('');
  const [tradesMax, setTradesMax] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(false);
  const [list, setList] = useState<any[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const [detailOpen, setDetailOpen] = useState<boolean>(false);
  const [detail, setDetail] = useState<any>(null);

  async function load() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit), sort, order });
      if (q) params.set('q', q);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await fetch(`/api/innox/trading/import/history?${params.toString()}`);
      const data = await res.json();
      let items: any[] = data?.success ? (data.list || []) : [];
      items = items.filter((it)=>{
        const tnum = Number(it?.stats?.totalTrades ?? 0);
        const wr = Number(it?.stats?.winRate ?? 0);
        const pnl = Number(it?.stats?.pnlUSD ?? 0);
        if (pnlMin && !(pnl >= Number(pnlMin))) return false;
        if (pnlMax && !(pnl <= Number(pnlMax))) return false;
        if (winRateMin && !(wr >= Number(winRateMin))) return false;
        if (winRateMax && !(wr <= Number(winRateMax))) return false;
        if (tradesMin && !(tnum >= Number(tradesMin))) return false;
        if (tradesMax && !(tnum <= Number(tradesMax))) return false;
        return true;
      });
      setList(items); setTotal(Number(data?.total || items.length));
    } finally { setLoading(false); }
  }

  useEffect(()=>{ load(); }, [page, limit, sort, order]);

  function resetAndSearch() { setPage(1); load(); }

  async function openDetail(importId: string) {
    setDetailOpen(true);
    setDetail({ loading: true, importId });
    try {
      const res = await fetch(`/api/innox/trading/import/${importId}`);
      const data = await res.json();
      if (data?.success) setDetail(data.item);
      else setDetail({ error: data?.error || t('common.loadFailed'), importId });
    } catch (e: any) { setDetail({ error: String(e?.message || e), importId }); }
  }

  const analysis = useMemo(()=> detail?.analysis || (detail?.payload ? analyzeStatement(detail.payload as ConvertResponse) : null), [detail]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  async function exportCsv() {
    const params = new URLSearchParams({ sort, order });
    if (q) params.set('q', q); if (from) params.set('from', from); if (to) params.set('to', to);
    const url = `/api/innox/trading/import/history/export?${params.toString()}`;
    window.open(url, '_blank');
  }

  async function batchDelete() {
    const ids = Object.keys(selected).filter(k=> selected[k]);
    if (!ids.length) { toast({ title: t('import.actions.selectToDelete'), status: 'info' }); return; }
    const ok = confirm(t('import.actions.confirmDelete', { count: ids.length }) as string);
    if (!ok) return;
    const res = await fetch('/api/innox/trading/import/batch-delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ importIds: ids }) });
    const data = await res.json();
    if (data?.success) { toast({ title: t('import.actions.deleted', { count: data.deleted }) as string, status: 'success' }); setSelected({}); resetAndSearch(); }
    else toast({ title: t('import.actions.deleteFailed'), description: String(data?.error || ''), status: 'error' });
  }

  // 上传任务轮询（当最近有 processing 任务时提示）
  const [jobImportId, setJobImportId] = useState<string>('');
  const [jobStatus, setJobStatus] = useState<string>('');
  useEffect(()=>{
    if (!jobImportId) return;
    let alive = true;
    const tick = async () => {
      try {
        const r = await fetch(`/api/innox/trading/import/job?importId=${encodeURIComponent(jobImportId)}`);
        const j = await r.json();
        if (alive && j?.success) setJobStatus(j.job?.status || '');
      } catch {}
    };
    tick();
    const id = setInterval(tick, 3000);
    return ()=> { alive = false; clearInterval(id); };
  }, [jobImportId]);

  const pageInfo = t('import.table.pageInfo', { page, totalPages, total }) as string;

  return (
    <Card>
      <CardHeader>
        <Heading size="sm">{t('import.explorer.title')}</Heading>
      </CardHeader>
      <CardBody>
        <VStack align="stretch" spacing={3}>
          <HStack spacing={2} wrap="wrap">
            <Input placeholder={t('import.search.placeholder') as string} value={q} onChange={(e)=> setQ(e.target.value)} width="200px" />
            <HStack>
              <Text>{t('common.from')}</Text>
              <Input type="date" value={from} onChange={(e)=> setFrom(e.target.value)} />
              <Text>{t('common.to')}</Text>
              <Input type="date" value={to} onChange={(e)=> setTo(e.target.value)} />
            </HStack>
            <HStack>
              <Text>{t('import.search.sort')}</Text>
              <Select value={sort} onChange={(e)=> setSort(e.target.value)} width="160px">
                <option value="createdAt">{t('import.search.sort.createdAt')}</option>
                <option value="size">{t('import.search.sort.size')}</option>
              </Select>
              <Select value={order} onChange={(e)=> setOrder(e.target.value)} width="120px">
                <option value="desc">{t('common.desc')}</option>
                <option value="asc">{t('common.asc')}</option>
              </Select>
            </HStack>
            <HStack>
              <Text>{t('common.perPage')}</Text>
              <Select value={limit} onChange={(e)=> setLimit(Number(e.target.value))} width="100px">
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </Select>
            </HStack>
          </HStack>

          <HStack spacing={2} wrap="wrap">
            <Text>{t('import.filters.title')}</Text>
            <HStack>
              <Text>{t('recent.stats.pnl')}</Text>
              <Input placeholder="min" value={pnlMin} onChange={(e)=> setPnlMin(e.target.value)} width="90px" />
              <Input placeholder="max" value={pnlMax} onChange={(e)=> setPnlMax(e.target.value)} width="90px" />
            </HStack>
            <HStack>
              <Text>{t('recent.stats.winRate')}</Text>
              <Input placeholder="min(0-1)" value={winRateMin} onChange={(e)=> setWinRateMin(e.target.value)} width="110px" />
              <Input placeholder="max(0-1)" value={winRateMax} onChange={(e)=> setWinRateMax(e.target.value)} width="110px" />
            </HStack>
            <HStack>
              <Text>{t('recent.stats.totalTrades')}</Text>
              <Input placeholder="min" value={tradesMin} onChange={(e)=> setTradesMin(e.target.value)} width="90px" />
              <Input placeholder="max" value={tradesMax} onChange={(e)=> setTradesMax(e.target.value)} width="90px" />
            </HStack>
            <Button onClick={resetAndSearch} isLoading={loading} colorScheme="blue">{t('import.filters.apply')}</Button>
            <Button variant="outline" onClick={exportCsv}>{t('import.actions.exportCsv')}</Button>
            <Button colorScheme="red" variant="outline" onClick={batchDelete}>{t('import.actions.batchDelete')}</Button>
            {jobStatus && <Badge colorScheme={jobStatus==='succeeded'?'green':jobStatus==='failed'?'red':'orange'}>{t('import.job')}: {jobStatus}</Badge>}
          </HStack>

          <Table size="sm" variant="simple">
            <Thead>
              <Tr>
                <Th><input type="checkbox" checked={Object.keys(selected).length>0 && list.every(it=> selected[it.importId])} onChange={(e)=> setSelected(prev=>{ const all = (e.target as HTMLInputElement).checked; const next: Record<string, boolean> = { ...prev }; for (const it of list) next[it.importId] = all; return next; })} /></Th>
                <Th>{t('import.table.time')}</Th>
                <Th>{t('import.table.file')}</Th>
                <Th isNumeric>{t('import.table.size')}</Th>
                <Th isNumeric>{t('import.table.trades')}</Th>
                <Th isNumeric>{t('import.table.winRate')}</Th>
                <Th isNumeric>{t('import.table.pnlUSD')}</Th>
              </Tr>
            </Thead>
            <Tbody>
              {list.map((it: any)=> (
                <Tr key={it.importId} _hover={{ bg: 'blackAlpha.50', cursor: 'pointer' }} onClick={(e:any)=>{ if (e?.target?.closest('input[type="checkbox"]')) return; openDetail(it.importId); }}>
                  <Td><input type="checkbox" checked={!!selected[it.importId]} onChange={(e)=> setSelected(s=> ({ ...s, [it.importId]: (e.target as HTMLInputElement).checked }))} /></Td>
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
              {!loading && list.length === 0 && (
                <Tr><Td colSpan={7}><Text fontSize="sm" color="gray.500">{t('common.noData')}</Text></Td></Tr>
              )}
            </Tbody>
          </Table>

          <PaginationBar page={page} limit={limit} total={total} isLoading={loading} onPageChangeAction={setPage} onLimitChangeAction={setLimit} />

          <CDrawer isOpen={detailOpen} placement="right" onClose={()=> setDetailOpen(false)} size="xl" children={(
            <>
              <DrawerOverlay />
              <DrawerContent>
                <DrawerHeader>{t('import.drawer.title')}: {detail?.filename || detail?.importId || ''}</DrawerHeader>
                <DrawerBody>
                  {detail?.loading && <Spinner size="sm" />}
                  {detail?.error && <Text color="red.400">{detail.error}</Text>}
                  {!detail?.loading && !detail?.error && (
                    <CTabs variant="enclosed" children={(
                      <>
                        <TabList>
                          <Tab>{t('import.drawer.overview')}</Tab>
                          <Tab>{t('import.drawer.rawJson')}</Tab>
                        </TabList>
                        <TabPanels>
                          <TabPanel>
                            {analysis ? (
                              <VStack align="stretch" spacing={2}>
                                <Text>{t('recent.stats.totalTrades')}: {analysis.stats.totalTrades}，{t('recent.stats.winRate')}: {(analysis.stats.winRate*100).toFixed(1)}{t('common.unit.percent', '%')}，{t('recent.stats.pnl')}(USD)：{analysis.stats.pnlUSD.toFixed(2)}</Text>
                              </VStack>
                            ) : (
                              <Text fontSize="sm" color="gray.500">{t('import.drawer.noStats')}</Text>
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
        </VStack>
      </CardBody>
    </Card>
  );
} 