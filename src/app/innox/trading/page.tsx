'use client';

import React, { useMemo, useState, useEffect } from 'react';
import {
  Box,
  Flex,
  Grid,
  GridItem,
  Heading,
  Text,
  Button,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  HStack,
  VStack,
  useColorModeValue,
  useToast,
  Select,
  Icon,
  Spinner,
  Badge,
  Checkbox,
  IconButton,
} from '@chakra-ui/react';
import BarChart from '@/components/charts/BarChart';
import PieChart from '@/components/charts/PieChart';
import LineChart from '@/components/charts/LineChart';
import { analyzeStatement, type ConvertResponse } from '@/utils/trading/statement-analytics';
import AccountCard from './_components/AccountCard';
import PortfolioSummaryChart from './_components/PortfolioSummaryChart';
import CurrencyBreakdownPie from './_components/CurrencyBreakdownPie';
import EquityAndDrawdown from './_components/EquityAndDrawdown';
import { useTranslation } from 'react-i18next';
import { MdPieChart, MdShowChart, MdRefresh, MdHistory, MdFileUpload, MdAutoAwesome, MdInsertChart, MdDelete } from 'react-icons/md';
import CircularProgress from 'components/charts/CircularProgress';
import MiniStatistics from 'components/admin/main/account/application/MiniStatistics';
import IconBox from 'components/icons/IconBox';
import { RiArrowUpSFill, RiArrowDownSFill } from 'react-icons/ri';
import ClassicDashboard from './_components/ClassicDashboard';
import AiReviewDrawer from './_components/AiReviewDrawer';

export default function TradingOverviewPage() {
  const { t } = useTranslation('innox/trading');
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [json, setJson] = useState<ConvertResponse | null>(null);
  const [timeframe, setTimeframe] = useState('1h');
  const [currentImport, setCurrentImport] = useState<{ importId?: string; createdAt?: string; filename?: string; accountName?: string } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadingName, setUploadingName] = useState<string>('');
  const [history, setHistory] = useState<Array<{ importId: string; createdAt: string; filename?: string; stats?: any; accountName?: string }>>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showReview, setShowReview] = useState(false);

  const analysis = useMemo(() => (json ? analyzeStatement(json) : null), [json]);

  function toYMD(d: Date) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  useEffect(() => {
    (async () => {
      try {
        if (json) return;
        const res = await fetch(`/api/innox/trading/import/history?limit=100&sort=createdAt&order=desc`);
        if (handleUnauthorized(res)) return;
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.error || t('common.loadFailed', '載入失敗'));
        const list: any[] = data?.list || [];
        // 改為友好的空狀態，不再報錯
        if (!list?.length) { setHistory([]); return; }
        const latest = list?.[0];
        setHistory(list.map((it:any)=> ({ importId: it.importId, createdAt: it.createdAt, filename: it.filename, stats: it.stats, accountName: it?.account?.name })));
        if (latest?.importId) {
          const dres = await fetch(`/api/innox/trading/import/${latest.importId}`);
          if (handleUnauthorized(dres)) return;
          const detail = await dres.json();
          if (detail?.success && detail?.item?.payload) {
            setJson(detail.item.payload as ConvertResponse);
            setCurrentImport({ importId: latest.importId, createdAt: latest.createdAt, filename: latest.filename, accountName: detail?.item?.account?.name });
          }
        }
      } catch (err: any) {
        // 僅在真正錯誤時提示，不因為沒有月結單而報錯
        toast({ title: t('common.error', '錯誤'), description: String(err?.message || err), status: 'error' });
      }
    })();
  }, []);

  // 依自然月份分組
  const groupedHistory = useMemo(() => {
    const groups = new Map<string, Array<{ importId: string; createdAt: string; filename?: string }>>();
    for (const it of history) {
      const d = new Date(it.createdAt);
      const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; // YYYY-MM
      const arr = groups.get(k) || [];
      arr.push(it);
      groups.set(k, arr);
    }
    return Array.from(groups.entries()).sort((a,b)=> b[0].localeCompare(a[0]));
  }, [history]);

  async function changeImport(importId: string) {
    if (!importId) return;
    try {
      const dres = await fetch(`/api/innox/trading/import/${importId}`);
      if (handleUnauthorized(dres)) return;
      const detail = await dres.json();
      if (detail?.success && detail?.item?.payload) {
        setJson(detail.item.payload as ConvertResponse);
        setCurrentImport({ importId, createdAt: detail?.item?.createdAt, filename: detail?.item?.filename, accountName: detail?.item?.account?.name });
      }
    } catch {}
  }

  function toggleSelect(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const set = new Set(prev);
      if (checked) set.add(id); else set.delete(id);
      return Array.from(set);
    });
  }

  function selectAll() {
    setSelectedIds(history.map(h => h.importId));
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  async function deleteSelected() {
    if (!selectedIds.length) return;
    const confirmText = selectedIds.length === 1
      ? t('import.confirmDeleteOne', '確認刪除該報告？此操作無法恢復。')
      : t('import.confirmDeleteMulti', '確認刪除選中的 {{count}} 個報告？此操作無法恢復。', { count: selectedIds.length });
    if (!window.confirm(confirmText)) return;
    try {
      const res = await fetch('/api/innox/trading/import/batch-delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ importIds: selectedIds }) });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (data?.success) {
        setHistory((prev)=> prev.filter(it=> !selectedIds.includes(it.importId)));
        if (currentImport?.importId && selectedIds.includes(currentImport.importId)) {
          setCurrentImport(null);
          setJson(null);
        }
        setSelectedIds([]);
        toast({ title: t('import.deleted', '已刪除'), description: t('import.deletedCount', '刪除 {{count}} 個報告', { count: data.deleted || selectedIds.length }), status: 'success' });
      } else {
        throw new Error(data?.error || t('import.deleteFailed', '刪除失敗'));
      }
    } catch (e: any) {
      toast({ title: t('common.error', '錯誤'), description: String(e?.message || e), status: 'error' });
    }
  }

  async function deleteOne(id: string) {
    setSelectedIds([id]);
    await deleteSelected();
  }

  async function triggerAiReview(importId: string) {
    try {
      if (!importId) return;
      const r = await fetch('/api/innox/trading/ai/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ importId }) });
      if (r.status === 401) { window.location.href = '/innox/sign-in'; return; }
    } catch {}
  }

  function handleUnauthorized(res: Response) {
    if (res && res.status === 401) {
      try { toast({ title: t('common.error'), description: t('common.unauthorized', '未授權'), status: 'error' }); } catch {}
      if (typeof window !== 'undefined') window.location.href = '/innox/sign-in';
      return true;
    }
    return false;
  }

  const uploadPdf = async (file: File) => {
    setUploading(true);
    setUploadingName(file?.name || '');
    try {
      const fd = new FormData();
      fd.append('file', file, file.name);
      let res = await fetch('/api/innox/trading/import?sync=1', { method: 'POST', body: fd });
      if (handleUnauthorized(res)) return;
      let data = await res.json();
      if (res.ok && data?.success && data?.payload) {
        setJson(data.payload as ConvertResponse);
        setCurrentImport({ importId: data.importId, filename: data.filename });
        toast({ title: t('common.ok'), status: 'success' });
        if (data.importId) triggerAiReview(String(data.importId));
        return;
      }
      if (data?.queued && data?.importId) {
        toast({ title: t('import.job') + ': ' + t('common.queued'), status: 'info' });
        setCurrentImport({ importId: data.importId, filename: file.name });
        const pollId = data.importId as string;
        const start = Date.now();
        const timeoutMs = 120000;
        while (Date.now() - start < timeoutMs) {
          await new Promise((r) => setTimeout(r, 2000));
          const dres = await fetch(`/api/innox/trading/import/${encodeURIComponent(pollId)}`);
          if (handleUnauthorized(dres)) return;
          const detail = await dres.json();
          if (detail?.success) {
            const st = String(detail?.item?.status || '');
            if (st === 'failed') {
              const errMsg = String(detail?.item?.error || t('common.convertFailed', 'convert failed'));
              throw new Error(errMsg);
            }
            if (detail?.item?.payload) {
              setJson(detail.item.payload as ConvertResponse);
              setCurrentImport({ importId: pollId, filename: file.name, createdAt: detail?.item?.createdAt });
              toast({ title: t('common.ok'), status: 'success' });
              triggerAiReview(pollId);
              return;
            }
          }
        }
        throw new Error(t('common.timeout', 'timeout'));
      }
      throw new Error(data?.error || t('common.convertFailed', 'convert failed'));
    } finally {
      setUploading(false);
      setUploadingName('');
    }
  };

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try { await uploadPdf(file); } catch (e: any) { toast({ title: t('common.error'), description: String(e?.message || e), status: 'error' }); }
  };

  // 拖拽上傳事件
  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); if (!dragActive) setDragActive(true); };
  const onDragEnter = (e: React.DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); if (!dragActive) setDragActive(true); };
  const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); if (dragActive) setDragActive(false); };
  const onDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault(); e.stopPropagation(); setDragActive(false);
    const files = (e.dataTransfer && e.dataTransfer.files) ? e.dataTransfer.files : null;
    if (!files || !files.length) return;
    const f = files[0];
    if (!(f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))) {
      toast({ title: t('common.error'), description: t('import.onlyPdf', '僅支持 PDF'), status: 'error' });
      return;
    }
    try { await uploadPdf(f as File); } catch (err: any) { toast({ title: t('common.error'), description: String(err?.message || err), status: 'error' }); }
  };

  const chartBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  // 新增：頁頭與統計卡片的主題背景與文字顏色（淺色風格）
  const heroBg = useColorModeValue('linear-gradient(135deg, #F8FBFF 0%, #EEF2FF 100%)', 'linear-gradient(135deg, rgba(27,37,75,0.95) 0%, rgba(17,28,68,0.9) 100%)');
  const heroTextColor = useColorModeValue('secondaryGray.900', 'white');
  const heroMuted = useColorModeValue('secondaryGray.600', 'whiteAlpha.700');
  const statsBg = useColorModeValue('linear-gradient(180deg, #F8FBFF 0%, #F2F6FF 100%)', 'linear-gradient(180deg, rgba(27,37,75,0.9) 0%, rgba(17,28,68,0.85) 100%)');
  const tileBg = useColorModeValue('white', 'whiteAlpha.100');
  const accentIconColor = useColorModeValue('brand.500','white');
  // 防止條件調用 Hook：以下顏色在渲染開始時一次性計算
  const listSelectedBg = useColorModeValue('blackAlpha.50','whiteAlpha.100');
  const dropAreaBaseBg = useColorModeValue('white', 'navy.800');
  const dropAreaText = useColorModeValue('secondaryGray.700', 'secondaryGray.300');
  const cardBoxShadow = useColorModeValue('0px 18px 40px rgba(112, 144, 176, 0.12)', 'none');
  const listGroupBg = useColorModeValue('gray.50', 'navy.700');

  // 本地化：將常見的周/月縮寫映射為多語言標籤
  const translateCategoryLabel = (label: string) => {
    const wkMap: Record<string, string> = {
      Sun: t('calendar.weekdays.Su'),
      Mon: t('calendar.weekdays.Mo'),
      Tue: t('calendar.weekdays.Tu'),
      Wed: t('calendar.weekdays.We'),
      Thu: t('calendar.weekdays.Th'),
      Fri: t('calendar.weekdays.Fr'),
      Sat: t('calendar.weekdays.Sa'),
    } as any;
    const monMap: Record<string, string> = {
      Jan: t('calendar.months.Jan'),
      Feb: t('calendar.months.Feb'),
      Mar: t('calendar.months.Mar'),
      Apr: t('calendar.months.Apr'),
      May: t('calendar.months.May'),
      Jun: t('calendar.months.Jun'),
      Jul: t('calendar.months.Jul'),
      Aug: t('calendar.months.Aug'),
      Sep: t('calendar.months.Sep'),
      Oct: t('calendar.months.Oct'),
      Nov: t('calendar.months.Nov'),
      Dec: t('calendar.months.Dec'),
    } as any;
    if (wkMap[label as keyof typeof wkMap]) return wkMap[label as keyof typeof wkMap];
    if (monMap[label as keyof typeof monMap]) return monMap[label as keyof typeof monMap];
    return label;
  };

  function buildBar(series: { label: string; value: number }[]) {
    return {
      chartData: [{ name: 'Value', data: series.map(s => s.value) }],
      chartOptions: {
        chart: { toolbar: { show: false }, background: 'transparent' },
        tooltip: {
          theme: 'dark',
          style: { fontSize: '12px' },
        },
        xaxis: {
          categories: series.map(s => translateCategoryLabel(s.label)),
          labels: { show: true, style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } },
          axisBorder: { show: false },
          axisTicks: { show: false },
        },
        yaxis: { show: false, labels: { show: false } },
        dataLabels: { enabled: false },
        grid: {
          show: true,
          borderColor: 'rgba(163, 174, 208, 0.3)',
          strokeDashArray: 5,
          yaxis: { lines: { show: true, opacity: 0.5 } },
          xaxis: { lines: { show: false } },
        },
        colors: ['var(--chakra-colors-brand-500)'],
        theme: { mode: 'light' },
        fill: {
          type: 'gradient',
          gradient: {
            type: 'vertical',
            shadeIntensity: 1,
            opacityFrom: 0.9,
            opacityTo: 0.1,
            colorStops: [[
              { offset: 0, color: 'var(--chakra-colors-brand-500)', opacity: 1 },
              { offset: 100, color: '#ffffff', opacity: 0 }
            ]],
          },
        },
        stroke: { show: false, width: 0 },
        plotOptions: { bar: { borderRadius: 10, columnWidth: '20px' } },
        states: {
          normal: { filter: { type: 'none' } },
          hover: { filter: { type: 'none' } },
          active: { filter: { type: 'none' } },
        },
      },
    } as any;
  }

  function buildPie(series: { label: string; value: number }[]) {
    const values = series.map((s) => s.value);
    const labels = series.map((s) => translateCategoryLabel(s.label));
    const total = values.reduce((a, b) => a + b, 0) || 1;
    return {
      chartData: values,
      chartOptions: {
        chart: { background: 'transparent' },
        labels,
        dataLabels: {
          enabled: true,
          formatter: (percent: number, opts?: any) => {
            const idx = typeof opts?.seriesIndex === 'number' ? opts.seriesIndex : -1;
            const val = idx >= 0 ? values[idx] : 0;
            const pct = Number.isFinite(percent) ? percent : (val / total) * 100;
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
        legend: { position: 'bottom' },
        theme: { mode: 'light' },
        colors: ['var(--chakra-colors-brand-500)', '#6AD2FF', '#E1E9F8', '#F6AD55', '#22C55E'],
        fill: { colors: ['var(--chakra-colors-brand-500)', '#6AD2FF', '#E1E9F8', '#F6AD55', '#22C55E'] },
        stroke: { show: false },
        states: { hover: { filter: { type: 'none' } }, active: { filter: { type: 'none' } } },
      },
    } as any;
  }

  function buildLine(series: { label: string; value: number }[]) {
    return {
      chartData: [{ name: 'Value', data: series.map(s => s.value) }],
      chartOptions: {
        chart: { toolbar: { show: false }, background: 'transparent' },
        tooltip: { theme: 'dark' },
        markers: { size: 0 },
        xaxis: {
          categories: series.map(s => translateCategoryLabel(s.label)),
          labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } },
          axisBorder: { show: false },
          axisTicks: { show: false },
        },
        yaxis: { labels: { style: { colors: '#A3AED0', fontSize: '12px', fontWeight: '500' } } },
        dataLabels: { enabled: false },
        grid: {
          strokeDashArray: 5,
          yaxis: { lines: { show: true } },
          xaxis: { lines: { show: true } },
        },
        stroke: { curve: 'smooth', width: 3.5 },
        colors: ['var(--chakra-colors-brand-500)'],
        fill: {
          type: 'gradient',
          gradient: {
            type: 'vertical',
            shadeIntensity: 0.35,
            opacityFrom: 0.35,
            opacityTo: 0,
          },
        },
        theme: { mode: 'light' },
      },
    } as any;
  }

  return (
    <Box>
      <Grid templateColumns={{ base: '1fr', md: '280px 1fr', lg: '320px 1fr', xl: '360px 1fr' }} gap={6}>
        {/* 左側操作區：歷史 + 上傳 */}
        <GridItem minW="0">
          <VStack align="stretch" spacing={6}>
            <Box bg={useColorModeValue('white', 'navy.800')} borderWidth="1px" borderColor={border} borderRadius="20px" boxShadow={useColorModeValue('0px 18px 40px rgba(112, 144, 176, 0.12)', 'none')}>
              <Box p="20px">
                				<Flex justify="space-between" align="center" mb={2}>
					<HStack align="center" spacing={2}>
						<Box w="6px" h="14px" borderRadius="4px" bg={useColorModeValue('brand.500', 'brand.400')} />
						<Heading size="sm">{t('import.sidebar.today', '今日/近期導入')}</Heading>
					</HStack>
					<Icon as={MdHistory} color="brand.500" boxSize="20px" />
				</Flex>
                <Text fontSize="xs" color="secondaryGray.600">{t('import.sidebar.tip', '點擊左側記錄以在右側預覽')}</Text>
                                  <HStack mt={3} spacing={3}>
                  <HStack as="label" cursor="pointer" spacing={2}>
                    <input type="checkbox" checked={selectedIds.length === history.length && history.length>0} onChange={(e)=> e.currentTarget.checked ? selectAll() : clearSelection()} />
                    <Text fontSize="sm">{t('common.selectAll', '全選')}</Text>
                  </HStack>
                  <Button size="xs" colorScheme="red" onClick={deleteSelected} isDisabled={!selectedIds.length} leftIcon={<Icon as={MdDelete} />}>{t('common.deleteSelected', '刪除所選')}</Button>
                </HStack>
              </Box>
              <Box maxH="420px" overflowY="auto" px="12px" pb="16px">
                {groupedHistory.map(([month, items]) => (
                  <Box key={month} mb="10px">
                                         <Box p="12px" bg={listGroupBg} borderRadius="12px" mb="10px">
                      <Text fontSize="sm" fontWeight="500" color="secondaryGray.600">{month}</Text>
                    </Box>
                    {items.map((it)=> (
                      <Box 
                        key={it.importId} 
                        borderWidth="1px" 
                        borderColor={border} 
                        borderRadius="12px" 
                        p="12px" 
                        mb="10px" 
                        cursor="pointer" 
                        bg={currentImport?.importId===it.importId ? listSelectedBg : 'transparent'} 
                        _hover={{ bg: listSelectedBg }}
                        transition="all 0.2s"
                        onClick={()=> changeImport(it.importId)}
                      >
                        <HStack align="center" justify="space-between" spacing={3}>
                          <HStack spacing={3} flex={1} align="center">
                            <input type="checkbox" checked={selectedIds.includes(it.importId)} onChange={(e)=> { e.stopPropagation(); toggleSelect(it.importId, e.currentTarget.checked); }} />
                            <VStack align="start" spacing={0} flex={1}>
                              <Text fontSize="sm" fontWeight="500" noOfLines={1}>{it.filename || it.importId}</Text>
                              <Text fontSize="xs" color="secondaryGray.600" mt={1}>{new Date(it.createdAt).toLocaleString()}</Text>
                            </VStack>
                          </HStack>
          <HStack>
                            {currentImport?.importId===it.importId && (
                              <Badge colorScheme="brand" variant="subtle" fontSize="xs">{t('common.current', '當前')}</Badge>
                            )}
                            <IconButton aria-label={t('common.delete', '刪除')} icon={<Icon as={MdDelete} />} size="sm" colorScheme="red" variant="ghost" onClick={(e)=> { e.stopPropagation(); deleteOne(it.importId); }} />
                          </HStack>
          </HStack>
                      </Box>
                    ))}
                  </Box>
                ))}
                {!groupedHistory.length && (
                  <Box p="12px" textAlign="center"><Text fontSize="sm" color="secondaryGray.600">{t('common.noData')}</Text></Box>
        )}
              </Box>
      </Box>

            {/* 上傳（保持原邏輯，但美化樣式） */}
      <Box
              p={6}
        borderWidth="2px"
        borderStyle="dashed"
              borderRadius="20px"
        borderColor={dragActive ? 'brand.500' : border}
              bg={dragActive ? 'brand.50' : dropAreaBaseBg}
              color={dropAreaText}
        textAlign="center"
              onDragOver={(e)=>{ e.preventDefault(); e.stopPropagation(); if (!dragActive) setDragActive(true); }}
              onDragEnter={(e)=>{ e.preventDefault(); e.stopPropagation(); if (!dragActive) setDragActive(true); }}
              onDragLeave={(e)=>{ e.preventDefault(); e.stopPropagation(); if (dragActive) setDragActive(false); }}
              onDrop={async (e)=>{ e.preventDefault(); e.stopPropagation(); setDragActive(false); const files = e.dataTransfer?.files; if (!files?.length) return; const f = files[0]; if (!(f.type==='application/pdf' || f.name.toLowerCase().endsWith('.pdf'))) { toast({ title: t('common.error'), description: t('import.onlyPdf', '僅支持 PDF'), status: 'error' }); return; } try { await uploadPdf(f as File); } catch (err:any) { toast({ title: t('common.error'), description: String(err?.message || err), status: 'error' }); } }}
        cursor="pointer"
              onClick={() => { if (uploading) return; (document.getElementById('pdfFile') as HTMLInputElement | null)?.click(); }}
        opacity={uploading ? 0.7 : 1}
              boxShadow={useColorModeValue('0px 18px 40px rgba(112, 144, 176, 0.08)', 'none')}
              transition="all 0.3s"
              _hover={{
                borderColor: 'brand.400',
                bg: useColorModeValue('gray.50', 'whiteAlpha.50')
              }}
      >
              <VStack spacing={3}>
          {uploading ? (
            <>
                    <Flex 
                      align="center" 
                      justify="center" 
                      borderRadius="50%" 
                      bg={useColorModeValue('secondaryGray.100', 'whiteAlpha.100')} 
                      w="56px" 
                      h="56px"
                    >
              <Spinner thickness='3px' speed='0.65s' emptyColor='gray.200' color='brand.500' size='md' />
                    </Flex>
                    <Heading size="md">{t('common:messages.loading')}</Heading>
                    {uploadingName ? (<Text fontSize="sm" color="secondaryGray.500">{uploadingName}</Text>) : null}
            </>
          ) : (
            <>
                    <Flex 
                      align="center" 
                      justify="center" 
                      borderRadius="50%" 
                      bg={useColorModeValue('secondaryGray.100', 'whiteAlpha.100')} 
                      w="56px" 
                      h="56px"
                    >
                      <Icon as={MdFileUpload} color="brand.500" boxSize="28px" />
                    </Flex>
                    <Heading size="md">{t('page.btnUploadPdf', '上載月結單')}</Heading>
                    <Text fontSize="sm" color="secondaryGray.500">{t('import.dropHint', '拖拽月結單至此或點擊上傳 PDF')}</Text>
            </>
          )}
        </VStack>
              <input id="pdfFile" type="file" accept="application/pdf" style={{ display: 'none' }} onChange={(e)=>{ const f = e.target.files?.[0]; if (f) uploadPdf(f); }} />
      </Box>
          </VStack>
        </GridItem>

        {/* 右側預覽區：圖表與統計 */}
        <GridItem minW="0">
          <VStack align="stretch" spacing={6}>
                         <Box p={6} borderRadius="20px" bg={heroBg} borderColor={border} boxShadow={cardBoxShadow}>
              <Flex align="center" justify="space-between" wrap="wrap" gap={3}>
                				<VStack align="start" spacing={1}>
					<HStack align="center" spacing={2}>
						<Box w="8px" h="18px" borderRadius="4px" bg={useColorModeValue('brand.500', 'brand.400')} />
						<Heading size="lg" color={heroTextColor}>{currentImport?.filename || t('page.title', '交易總覽（月結單導入）')}</Heading>
					</HStack>
					{currentImport?.createdAt && (
						<Text fontSize="sm" color={heroMuted}>{new Date(currentImport.createdAt).toLocaleString()} · {currentImport.accountName || currentImport.importId}</Text>
					)}
                </VStack>
                <HStack>
                  {currentImport?.importId && (
                    <Button 
                      size="md" 
                      colorScheme="brand" 
                      leftIcon={<Icon as={MdAutoAwesome} />}
                      onClick={()=> setShowReview(true)}
                    >
                      {t('aiReview.run', '生成AI點評')}
                    </Button>
                  )}
                </HStack>
                  </Flex>
                </Box>

            {analysis ? (
              <ClassicDashboard rows={(json?.trades?.rows || []) as any} importId={currentImport?.importId} />
            ) : (
                             <Box 
                bg={chartBg} 
                borderRadius="20px" 
                boxShadow={cardBoxShadow}
              >
                <Box p="24px" textAlign="center">
                  <VStack spacing={4}>
                    <Icon as={MdInsertChart} boxSize="48px" color="gray.300" />
                    <Heading size="md" color="gray.500">{t('common.noData')}</Heading>
                    <Text color="gray.400">{t('import.uploadOrSelect', '請上傳或選擇交易報表')}</Text>
                    </VStack>
          </Box>
        </Box>
      )}
          </VStack>
        </GridItem>
      </Grid>
      <AiReviewDrawer isOpen={showReview} onCloseAction={() => setShowReview(false)} importId={currentImport?.importId} />
    </Box>
  );
}

// 輔助：右上角總量徽記
function BadgeLike(props: { total: number }) {
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const bgButton = useColorModeValue('secondaryGray.300', 'whiteAlpha.100');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  return (
    <Box borderWidth="1px" borderColor={border} bg={bgButton} px="10px" py="4px" borderRadius="10px" fontSize="sm" color={textColor}
      title={String(props.total)}>{props.total}</Box>
  );
}

function StatCard(props: { label: string; value: string | number }) {
  const { label, value } = props;
  const bg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  return (
    <Box bg={bg} borderWidth="1px" borderColor={border}>
      <Box p="24px">
        <Stat>
          <StatLabel>{label}</StatLabel>
          <StatNumber>{value}</StatNumber>
          <StatHelpText></StatHelpText>
        </Stat>
      </Box>
    </Box>
  );
}

function ChartCard(props: { title: string; series: any }) {
  const { title, series } = props;
  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const iconColor = useColorModeValue('brand.500', 'white');
  const bgButton = useColorModeValue('secondaryGray.300', 'whiteAlpha.100');
  const bgHover = useColorModeValue({ bg: 'secondaryGray.400' }, { bg: 'whiteAlpha.50' });
  const bgFocus = useColorModeValue({ bg: 'secondaryGray.300' }, { bg: 'whiteAlpha.100' });
  return (
    <Box bg={cardBg} borderWidth="1px" borderColor={border} p="24px">
      <Flex justify="space-between" mb="14px" align="center">
        <HStack align="center" spacing={2}>
          <Box w="6px" h="14px" borderRadius="4px" bg={useColorModeValue('brand.500', 'brand.400')} />
          <Text color={textColor} fontSize="lg" fontWeight="700" lineHeight="100%">{title}</Text>
        </HStack>
        <Button alignItems="center" justifyContent="center" bg={bgButton} _hover={bgHover} _focus={bgFocus} _active={bgFocus} w="37px" h="37px" lineHeight="100%" borderRadius="10px">
          <Icon as={MdShowChart} color={iconColor} w="20px" h="20px" />
        </Button>
      </Flex>
      <Box w="100%" h={{ base: '300px', lg: '340px' }}>
        <BarChart chartData={series.chartData} chartOptions={series.chartOptions} />
      </Box>
    </Box>
  );
}

function PieCard(props: { title: string; series: any }) {
  const { title, series } = props;
  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const iconColor = useColorModeValue('brand.500', 'white');
  const bgButton = useColorModeValue('secondaryGray.300', 'whiteAlpha.100');
  const bgHover = useColorModeValue({ bg: 'secondaryGray.400' }, { bg: 'whiteAlpha.50' });
  const bgFocus = useColorModeValue({ bg: 'secondaryGray.300' }, { bg: 'whiteAlpha.100' });
  return (
    <Box bg={cardBg} borderWidth="1px" borderColor={border} p="24px">
      <Flex justify="space-between" mb="14px" align="center">
        <HStack align="center" spacing={2}>
          <Box w="6px" h="14px" borderRadius="4px" bg={useColorModeValue('brand.500', 'brand.400')} />
          <Text color={textColor} fontSize="lg" fontWeight="700" lineHeight="100%">{title}</Text>
        </HStack>
        <Button alignItems="center" justifyContent="center" bg={bgButton} _hover={bgHover} _focus={bgFocus} _active={bgFocus} w="37px" h="37px" lineHeight="100%" borderRadius="10px">
          <Icon as={MdPieChart} color={iconColor} w="20px" h="20px" />
        </Button>
      </Flex>
      <Box w="100%" h={{ base: '300px', lg: '340px' }}>
        <PieChart chartData={series.chartData} chartOptions={series.chartOptions} />
      </Box>
    </Box>
  );
}

function LineCard(props: { title: string; series: any }) {
  const { title, series } = props;
  const cardBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const iconColor = useColorModeValue('brand.500', 'white');
  const bgButton = useColorModeValue('secondaryGray.300', 'whiteAlpha.100');
  const bgHover = useColorModeValue({ bg: 'secondaryGray.400' }, { bg: 'whiteAlpha.50' });
  const bgFocus = useColorModeValue({ bg: 'secondaryGray.300' }, { bg: 'whiteAlpha.100' });
  return (
    <Box bg={cardBg} borderWidth="1px" borderColor={border} p="24px">
      <Flex justify="space-between" mb="14px" align="center">
        <HStack align="center" spacing={2}>
          <Box w="6px" h="14px" borderRadius="4px" bg={useColorModeValue('brand.500', 'brand.400')} />
          <Text color={textColor} fontSize="lg" fontWeight="700" lineHeight="100%">{title}</Text>
        </HStack>
        <Button alignItems="center" justifyContent="center" bg={bgButton} _hover={bgHover} _focus={bgFocus} _active={bgFocus} w="37px" h="37px" lineHeight="100%" borderRadius="10px">
          <Icon as={MdShowChart} color={iconColor} w="20px" h="20px" />
        </Button>
      </Flex>
      <Box w="100%" h={{ base: '300px', lg: '340px' }}>
        <LineChart chartData={series.chartData} chartOptions={series.chartOptions} />
      </Box>
    </Box>
  );
} 