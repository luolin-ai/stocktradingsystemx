"use client";

import { useTranslation } from 'react-i18next';
import { useState, useCallback, useEffect, useRef } from 'react';
import {
  Box,
  VStack,
  HStack,
  Text,
  Button,
  Heading,
  Icon,
  useColorModeValue,
  useToast,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Table,
  TableContainer,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  FormControl,
  FormLabel,
  Select,
  Input,
  Avatar,
  SimpleGrid,
  useToken,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
} from '@chakra-ui/react';
import { ChevronDownIcon } from '@chakra-ui/icons';
import { MdAnalytics, MdShowChart } from 'react-icons/md';

// 常見 Yahoo Screener 行業/板塊選項（值為上游識別用英文）
const SECTORS = [
  '',
  'Technology',
  'Communication Services',
  'Consumer Cyclical',
  'Consumer Defensive',
  'Energy',
  'Financial Services',
  'Healthcare',
  'Industrials',
  'Basic Materials',
  'Utilities',
  'Real Estate',
];

const INDUSTRIES_BY_SECTOR: Record<string, string[]> = {
  '': [''],
  Technology: ['', 'Semiconductors', 'Software—Application', 'Software—Infrastructure', 'Information Technology Services', 'Communication Equipment', 'Consumer Electronics'],
  'Communication Services': ['', 'Internet Content & Information', 'Telecom Services', 'Entertainment', 'Electronic Gaming & Multimedia', 'Advertising Agencies'],
  'Consumer Cyclical': ['', 'Auto Manufacturers', 'Apparel Retail', 'Internet Retail', 'Lodging'],
  'Consumer Defensive': ['', 'Beverages—Non-Alcoholic', 'Household & Personal Products', 'Discount Stores'],
  Energy: ['', 'Oil & Gas Integrated', 'Oil & Gas E&P', 'Oil & Gas Midstream'],
  'Financial Services': ['', 'Banks—Regional', 'Capital Markets', 'Insurance—Diversified', 'Asset Management'],
  Healthcare: ['', 'Biotechnology', 'Drug Manufacturers—General', 'Medical Devices'],
  Industrials: ['', 'Specialty Industrial Machinery', 'Aerospace & Defense', 'Integrated Freight & Logistics'],
  'Basic Materials': ['', 'Chemicals', 'Copper', 'Steel'],
  Utilities: ['', 'Utilities—Regulated Electric', 'Utilities—Independent Power Producers'],
  'Real Estate': ['', 'REIT—Specialty', 'REIT—Retail', 'REIT—Residential'],
};

// ThemedSelect：使用品牌色的自定義下拉，避免原生 select 的藍色高亮
function ThemedSelect(props: { value: string; onChange: (v: string) => void; options: Array<{ value: string; label: string }>; placeholder?: string; }) {
  const { value, onChange, options, placeholder } = props;
  const [brand500, brand400, gray200, bgLight, bgDark] = useToken('colors', ['brand.500', 'brand.400', 'gray.200', 'white', 'navy.700']);
  const brand = useColorModeValue(brand500, brand400);
  const bg = useColorModeValue(bgLight, bgDark);
  const active = options.find((o) => String(o.value) === String(value));
  return (
    <Menu matchWidth children={(
      <>
        <MenuButton as={Button} variant="outline" h="40px" rightIcon={<ChevronDownIcon />} w="100%"
          bg={bg}
          _hover={{ borderColor: brand }}
          _active={{ borderColor: brand }}
          _focusVisible={{ borderColor: brand, boxShadow: `0 0 0 1px ${brand}` }}
        >
          {active ? active.label : (placeholder || '')}
        </MenuButton>
        <MenuList maxH="260px" overflowY="auto" w="100%">
          {options.map((o) => (
            <MenuItem key={o.value}
              onClick={() => onChange(o.value)}
              bg={String(o.value) === String(value) ? brand : undefined}
              color={String(o.value) === String(value) ? 'white' : undefined}
              _hover={{ bg: brand, color: 'white' }}
            >
              {o.label}
            </MenuItem>
          ))}
        </MenuList>
      </>
    )} />
  );
}

const ScreenerPage: React.FC = () => {
  const { t } = useTranslation();
  const toast = useToast();
  
  // 颜色模式
  const brandColor = useColorModeValue('brand.500', 'brand.400');
  const [brand500, brand400] = useToken('colors', ['brand.500', 'brand.400']);
  const brandFocus = useColorModeValue(brand500, brand400);
  const commonFieldProps: any = { h: '40px', focusBorderColor: brandColor, _focusVisible: { boxShadow: `0 0 0 1px ${brandFocus}` }, _hover: { borderColor: brandColor } };

  // 状态管理（筛选条件+数据）
  const [records, setRecords] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [start, setStart] = useState<number>(0);
  const [returned, setReturned] = useState<number>(0);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);

  const [market, setMarket] = useState<'hk' | 'us' | 'all'>('hk');
  const [size, setSize] = useState<number>(50);
  const [sortField, setSortField] = useState<string>('intradaymarketcap');
  const [sortType, setSortType] = useState<'DESC' | 'ASC'>('DESC');
  const [sector, setSector] = useState<string>('');
  const [industry, setIndustry] = useState<string>('');
  // 新增：常用數值篩選
  const [pctRange, setPctRange] = useState<'all'|'lt0'|'0to5'|'gt5'>('all');
  const [priceMin, setPriceMin] = useState<string>('');
  const [priceMax, setPriceMax] = useState<string>('');
  const [mcapMin, setMcapMin] = useState<string>('');
  const [mcapMax, setMcapMax] = useState<string>('');
  // 額外：交易所/成交量/漲跌額/PE
  const [exchange, setExchange] = useState<string>('');
  const [vol3mMin, setVol3mMin] = useState<string>('');
  const [vol3mMax, setVol3mMax] = useState<string>('');
  const [volDayMin, setVolDayMin] = useState<string>('');
  const [volDayMax, setVolDayMax] = useState<string>('');
  const [chgAbsMin, setChgAbsMin] = useState<string>('');
  const [chgAbsMax, setChgAbsMax] = useState<string>('');
  const [peMin, setPeMin] = useState<string>('');
  const [peMax, setPeMax] = useState<string>('');
  // Horizontal scroll ref for table container
  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  // Attach non-passive wheel handler to convert vertical scroll to horizontal within the table container only
  useEffect(() => {
    const el = tableScrollRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        el.scrollLeft += e.deltaY;
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
      }
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => { el.removeEventListener('wheel', handler as any); };
  }, [tableScrollRef]);

  // 使用實際後端接口進行篩選
  const runRealScreener = useCallback(async () => {
    setIsLoading(true);
    try {
      // 構建 operands（僅加入已選條件）
      const baseOperands = (region?: 'hk' | 'us') => {
        const ops: any[] = [];
        if (region) {
          ops.push({ operator: 'eq', operands: ['region', region] });
        }
        if (sector) {
          ops.push({ operator: 'eq', operands: ['sector', sector] });
        }
        if (industry) {
          ops.push({ operator: 'eq', operands: ['industry', industry] });
        }
        // 交易所（exchange）
        if (exchange) {
          ops.push({ operator: 'eq', operands: ['exchange', exchange] });
        }
        // 漲跌幅（percentchange）
        if (pctRange !== 'all') {
          if (pctRange === 'lt0') {
            ops.push({ operator: 'lt', operands: ['percentchange', 0] });
          } else if (pctRange === '0to5') {
            ops.push({ operator: 'btwn', operands: ['percentchange', 0, 5] });
          } else if (pctRange === 'gt5') {
            ops.push({ operator: 'gt', operands: ['percentchange', 5] });
          }
        }
        // 價格（intradayprice）
        const pMin = Number(priceMin);
        const pMax = Number(priceMax);
        const hasPMin = Number.isFinite(pMin) && priceMin !== '';
        const hasPMax = Number.isFinite(pMax) && priceMax !== '';
        if (hasPMin && hasPMax) {
          ops.push({ operator: 'btwn', operands: ['intradayprice', pMin, pMax] });
        } else if (hasPMin) {
          ops.push({ operator: 'gt', operands: ['intradayprice', pMin] });
        } else if (hasPMax) {
          ops.push({ operator: 'lt', operands: ['intradayprice', pMax] });
        }
        // 市值（intradaymarketcap）
        const mcMin = Number(mcapMin);
        const mcMax = Number(mcapMax);
        const hasMcMin = Number.isFinite(mcMin) && mcapMin !== '';
        const hasMcMax = Number.isFinite(mcMax) && mcapMax !== '';
        if (hasMcMin && hasMcMax) {
          ops.push({ operator: 'btwn', operands: ['intradaymarketcap', mcMin, mcMax] });
        } else if (hasMcMin) {
          ops.push({ operator: 'gt', operands: ['intradaymarketcap', mcMin] });
        } else if (hasMcMax) {
          ops.push({ operator: 'lt', operands: ['intradaymarketcap', mcMax] });
        }
        return ops;
      };

      const addRange = (ops: any[], key: string, minStr: string, maxStr: string) => {
        const mn = Number(minStr);
        const mx = Number(maxStr);
        const hasMn = Number.isFinite(mn) && minStr !== '';
        const hasMx = Number.isFinite(mx) && maxStr !== '';
        if (hasMn && hasMx) ops.push({ operator: 'btwn', operands: [key, mn, mx] });
        else if (hasMn) ops.push({ operator: 'gt', operands: [key, mn] });
        else if (hasMx) ops.push({ operator: 'lt', operands: [key, mx] });
      };

      const buildPayload = (operands: any[]) => {
        // 追加量能/漲跌額/PE 範圍條件
        addRange(operands, 'avgdailyvol3m', vol3mMin, vol3mMax);
        addRange(operands, 'dayvolume', volDayMin, volDayMax);
        addRange(operands, 'intradaypricechange', chgAbsMin, chgAbsMax);
        addRange(operands, 'peratio.lasttwelvemonths', peMin, peMax);
        return ({
          size: Math.max(1, Math.min(500, Number(size) || 100)),
          offset: Math.max(0, (Number(page) - 1) * Math.max(1, Math.min(500, Number(size) || 100))),
          sortType,
          sortField,
          quoteType: 'EQUITY',
          topOperator: 'AND',
          includeFields: [
            'ticker','companyshortname','intradayprice','intradaypricechange','percentchange','dayvolume','avgdailyvol3m','intradaymarketcap',
            'peratio.lasttwelvemonths','day_open_price','fiftytwowklow','fiftytwowkhigh','region','sector','industry','indices'
          ],
          query: {
            operator: 'and',
            operands,
          },
        });
      };

      if (market === 'all') {
        const [hkRes, usRes] = await Promise.allSettled([
          fetch(`/api/innox/screener/search?market=hk`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildPayload(baseOperands('hk'))),
          }),
          fetch(`/api/innox/screener/search?market=us`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildPayload(baseOperands('us'))),
          }),
        ]);

        const lists: any[] = [];
        const pickList = async (res: PromiseSettledResult<Response>) => {
          if (res.status === 'fulfilled' && res.value.ok) {
            const json = await res.value.json().catch(() => ({}));
            const list = json?.finance?.result?.[0]?.records || [];
            lists.push(...list);
          }
        };
        await pickList(hkRes);
        await pickList(usRes);

        // 合併後按當前排序字段與方向排序
        const sorted = [...lists].sort((a: any, b: any) => {
          const dir = sortType === 'ASC' ? 1 : -1;
          const av = a?.[sortField]?.raw ?? a?.[sortField] ?? 0;
          const bv = b?.[sortField]?.raw ?? b?.[sortField] ?? 0;
          return (av - bv) * dir;
        });
        const pageSize = Math.max(1, Math.min(500, Number(size) || 100));
        const startIdx = Math.max(0, (Number(page) - 1) * pageSize);
        const merged = sorted.slice(startIdx, startIdx + pageSize);
        setRecords(merged);
        setTotal(sorted.length);
        setStart(startIdx);
        setReturned(merged.length);
        setHasLoaded(true);
        /* success toast suppressed */
      } else {
        const operands = baseOperands(market);
        const payload = buildPayload(operands);
        const res = await fetch(`/api/innox/screener/search?market=${encodeURIComponent(market)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const errTxt = await res.text().catch(() => '');
          throw new Error(errTxt || '上游錯誤');
        }
        const json = await res.json();
        const result = json?.finance?.result?.[0];
        const list = result?.records || [];
        const totalCount = Number(result?.total) || list.length;
        const startFromApi = Number(result?.start ?? 0) || 0;
        const countFromApi = Number(result?.count ?? list.length) || list.length;
        setRecords(list);
        setTotal(totalCount);
        setStart(startFromApi);
        setReturned(countFromApi);
        setHasLoaded(true);
        /* success toast suppressed */
      }
    } catch (e: any) {
      toast({ title: t('innox/screener:messages.screeningFailed'), description: e?.message || String(e), status: 'error', duration: 3500, isClosable: true });
    } finally {
      setIsLoading(false);
    }
  }, [market, size, sortField, sortType, sector, industry, pctRange, priceMin, priceMax, mcapMin, mcapMax, exchange, vol3mMin, vol3mMax, volDayMin, volDayMax, chgAbsMin, chgAbsMax, peMin, peMax, page, toast]);

  // 首次进入页面时自动拉取数据（默认 size 已为 50）
  useEffect(() => {
    runRealScreener();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 分頁變更時自動刷新（避免首次自動觸發）
  useEffect(() => {
    if (hasLoaded) {
      runRealScreener();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const industryOptions = INDUSTRIES_BY_SECTOR[sector] || [''];
  const hasAnyLogo = records.some((r) => !!r?.logoUrl);

  return (
    <Box p={6} maxW="1400px" mx="auto">
      {/* 条件表单 */}
      <VStack spacing={4} align="stretch" mb={6} borderWidth="1px" borderRadius="lg" p={4} boxShadow="sm" bg={useColorModeValue('white','navy.700')}> 
        <SimpleGrid columns={{ base: 2, xl: 6 }} spacing={4} alignItems="end">
          <FormControl>
            <FormLabel>{t('innox/screener:filters.country')}</FormLabel>
            <ThemedSelect
              value={market}
              onChange={(v) => setMarket(v as any)}
              options={[
                { value: 'hk', label: t('innox/screener:markets.hk') },
                { value: 'us', label: t('innox/screener:markets.us') },
                { value: 'all', label: t('innox/screener:markets.all') },
              ]}
              placeholder={t('innox/screener:filters.country')}
            />
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:filters.industry')}</FormLabel>
            <ThemedSelect
              value={sector}
              onChange={(v) => { setSector(v); setIndustry(''); }}
              options={SECTORS.map(s => ({ value: s, label: s ? t(`innox/screener:filters.industries.${s}`) : t('innox/screener:form.all') }))}
              placeholder={t('innox/screener:filters.industry')}
            />
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:filters.selectIndustry')}</FormLabel>
            <ThemedSelect
              value={industry}
              onChange={(v) => setIndustry(v)}
              options={(industryOptions.length ? industryOptions : ['']).map(ind => ({ value: ind, label: ind ? t(`innox/screener:filters.subIndustries.${ind}`) : t('innox/screener:form.all') }))}
              placeholder={t('innox/screener:filters.selectIndustry')}
            />
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.percentChange')}</FormLabel>
            <ThemedSelect
              value={pctRange}
              onChange={(v) => setPctRange(v as any)}
              options={[
                { value: 'all', label: t('innox/screener:form.all') },
                { value: 'lt0', label: t('innox/screener:form.lt0') },
                { value: '0to5', label: t('innox/screener:form.0to5') },
                { value: 'gt5', label: t('innox/screener:form.gt5') },
              ]}
              placeholder={t('innox/screener:form.percentChange')}
            />
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.exchange')}</FormLabel>
            <ThemedSelect
              value={exchange}
              onChange={(v) => setExchange(v)}
              options={[
                { value: '', label: t('innox/screener:form.all') },
                { value: 'HKG', label: 'HKG' },
                { value: 'NMS', label: 'NMS' },
                { value: 'NYQ', label: 'NYQ' },
                { value: 'NGM', label: 'NGM' },
              ]}
              placeholder={t('innox/screener:form.exchange')}
            />
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.volume3m')}</FormLabel>
            <HStack>
              <Input placeholder={t('innox/screener:form.min')} value={vol3mMin} onChange={(e) => setVol3mMin(e.target.value)} {...commonFieldProps} />
              <Input placeholder={t('innox/screener:form.max')} value={vol3mMax} onChange={(e) => setVol3mMax(e.target.value)} {...commonFieldProps} />
            </HStack>
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.volumeDay')}</FormLabel>
            <HStack>
              <Input placeholder={t('innox/screener:form.min')} value={volDayMin} onChange={(e) => setVolDayMin(e.target.value)} {...commonFieldProps} />
              <Input placeholder={t('innox/screener:form.max')} value={volDayMax} onChange={(e) => setVolDayMax(e.target.value)} {...commonFieldProps} />
            </HStack>
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.priceChange')}</FormLabel>
            <HStack>
              <Input placeholder={t('innox/screener:form.min')} value={chgAbsMin} onChange={(e) => setChgAbsMin(e.target.value)} {...commonFieldProps} />
              <Input placeholder={t('innox/screener:form.max')} value={chgAbsMax} onChange={(e) => setChgAbsMax(e.target.value)} {...commonFieldProps} />
            </HStack>
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.peLtm')}</FormLabel>
            <HStack>
              <Input placeholder={t('innox/screener:form.min')} value={peMin} onChange={(e) => setPeMin(e.target.value)} {...commonFieldProps} />
              <Input placeholder={t('innox/screener:form.max')} value={peMax} onChange={(e) => setPeMax(e.target.value)} {...commonFieldProps} />
            </HStack>
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.priceRange')}</FormLabel>
            <HStack>
              <Input placeholder={t('innox/screener:form.min')} value={priceMin} onChange={(e) => setPriceMin(e.target.value)} {...commonFieldProps} />
              <Input placeholder={t('innox/screener:form.max')} value={priceMax} onChange={(e) => setPriceMax(e.target.value)} {...commonFieldProps} />
                  </HStack>
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.marketCapRange')}</FormLabel>
            <HStack>
              <Input placeholder={t('innox/screener:form.min')} value={mcapMin} onChange={(e) => setMcapMin(e.target.value)} {...commonFieldProps} />
              <Input placeholder={t('innox/screener:form.max')} value={mcapMax} onChange={(e) => setMcapMax(e.target.value)} {...commonFieldProps} />
                  </HStack>
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.sortField')}</FormLabel>
            <ThemedSelect
              value={sortField}
              onChange={(v) => setSortField(v as any)}
              options={[
                { value: 'intradaymarketcap', label: t('innox/screener:table.marketCap') },
                { value: 'intradayprice', label: t('innox/screener:table.stockPrice') },
                { value: 'percentchange', label: t('innox/screener:table.changePercent') },
                { value: 'avgdailyvol3m', label: t('innox/screener:form.volume3m') },
              ]}
              placeholder={t('innox/screener:form.sortField')}
            />
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.sortDirection')}</FormLabel>
            <ThemedSelect
              value={sortType}
              onChange={(v) => setSortType(v as any)}
              options={[
                { value: 'DESC', label: t('innox/screener:form.desc') },
                { value: 'ASC', label: t('innox/screener:form.asc') },
              ]}
              placeholder={t('innox/screener:form.sortDirection')}
            />
          </FormControl>

          <FormControl>
            <FormLabel>{t('innox/screener:form.size')}</FormLabel>
            <Input type="number" min={1} max={500} value={size} onChange={(e) => setSize(Number(e.target.value))} {...commonFieldProps} />
          </FormControl>
        </SimpleGrid>
        <HStack justify="flex-end">
          <Button colorScheme="brand" onClick={runRealScreener} isLoading={isLoading} rightIcon={<Icon as={MdShowChart} />}>{t('innox/screener:form.run')}</Button>
          <Button variant="outline" onClick={()=>{
            setMarket('hk'); setSector(''); setIndustry(''); setPctRange('all'); setExchange('');
            setVol3mMin(''); setVol3mMax(''); setVolDayMin(''); setVolDayMax('');
            setChgAbsMin(''); setChgAbsMax(''); setPeMin(''); setPeMax('');
            setPriceMin(''); setPriceMax(''); setMcapMin(''); setMcapMax('');
            setSortField('intradaymarketcap'); setSortType('DESC'); setSize(50);
          }}>{t('common:buttons.reset', { defaultValue: '重置' })}</Button>
        </HStack>
            </VStack>

      {/* 结果表格（容器内滚动，保留表格样式） */}
      <TableContainer
        ref={tableScrollRef as any}
        overflowX="auto"
        overflowY="hidden"
        sx={{
          scrollbarWidth: 'thin',
          '&::-webkit-scrollbar': { height: '8px' },
          '&::-webkit-scrollbar-thumb': { backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: '8px' },
          overscrollBehavior: 'contain',
          touchAction: 'pan-x',
        }}
      >
      <Table variant="simple" minW="1100px" sx={{
        'tbody tr:nth-of-type(odd)': { backgroundColor: useColorModeValue('blackAlpha.50','whiteAlpha.50') },
        'tbody tr:hover': { backgroundColor: useColorModeValue('purple.50','whiteAlpha.200') },
      }}>
        <Thead>
          <Tr>
            {hasAnyLogo && (<Th whiteSpace="nowrap">{t('innox/screener:table.logo')}</Th>)}
            <Th whiteSpace="nowrap">{t('innox/screener:table.ticker')}</Th>
            <Th whiteSpace="nowrap">{t('innox/screener:table.companyName')}</Th>
            <Th whiteSpace="nowrap">{t('innox/screener:table.industry')}</Th>
            <Th isNumeric whiteSpace="nowrap">{t('innox/screener:table.marketCap')}</Th>
            <Th isNumeric whiteSpace="nowrap">{t('innox/screener:table.stockPrice')}</Th>
            <Th isNumeric whiteSpace="nowrap" position="sticky" top={0} bg={useColorModeValue('gray.50','navy.700')}>{t('innox/screener:table.changePercent')}</Th>
            <Th isNumeric whiteSpace="nowrap">{t('innox/screener:table.volume')}</Th>
            <Th isNumeric whiteSpace="nowrap">{t('innox/screener:table.lowHigh52W')}</Th>
            <Th isNumeric whiteSpace="nowrap">{t('innox/screener:table.peRatio')}</Th>
            <Th isNumeric whiteSpace="nowrap">{t('innox/screener:table.pbRatio')}</Th>
            <Th isNumeric whiteSpace="nowrap">{t('innox/screener:table.dividendYield')}</Th>
          </Tr>
        </Thead>
        <Tbody>
          {records.map((r, i) => (
            <Tr key={i}>
              {hasAnyLogo && (
              <Td>
                  {r?.logoUrl ? <Avatar size="sm" name={r?.ticker} src={r?.logoUrl} /> : null}
              </Td>
              )}
              <Td>{r?.ticker ?? '-'}</Td>
              <Td>{r?.companyName ?? r?.companyshortname ?? r?.ticker ?? '-'}</Td>
              <Td>{r?.industry ?? '-'}</Td>
              <Td isNumeric>{r?.marketCap?.fmt ?? (r?.marketCap?.raw ? r.marketCap.raw.toLocaleString() : '-')}</Td>
              <Td isNumeric>{r?.regularMarketPrice?.fmt ?? (r?.regularMarketPrice?.raw != null ? Number(r.regularMarketPrice.raw).toFixed(2) : '-')}</Td>
              <Td isNumeric color={(r?.regularMarketChangePercent?.raw ?? 0) >= 0 ? 'green.500' : 'red.500'}>
                {r?.regularMarketChangePercent?.fmt ?? (r?.regularMarketChangePercent?.raw != null ? `${(Number(r.regularMarketChangePercent.raw)).toFixed(2)}%` : '-')}
              </Td>
              <Td isNumeric>{r?.regularMarketVolume?.fmt ?? (r?.regularMarketVolume?.raw != null ? Number(r.regularMarketVolume.raw).toLocaleString() : '-')}</Td>
              <Td isNumeric>{(() => {
                const low = r?.fiftyTwoWeekLow?.fmt ?? (r?.fiftyTwoWeekLow?.raw != null ? Number(r.fiftyTwoWeekLow.raw).toFixed(2) : null);
                const high = r?.fiftyTwoWeekHigh?.fmt ?? (r?.fiftyTwoWeekHigh?.raw != null ? Number(r.fiftyTwoWeekHigh.raw).toFixed(2) : null);
                return low && high ? `${low} / ${high}` : '-';
              })()}</Td>
              <Td isNumeric>{r?.peRatioLtm?.fmt ?? (r?.peRatioLtm?.raw != null ? Number(r.peRatioLtm.raw).toFixed(2) : '-')}</Td>
              <Td isNumeric>{r?.pbRatio?.fmt ?? (r?.pbRatio?.raw != null ? Number(r.pbRatio.raw).toFixed(2) : '-')}</Td>
              <Td isNumeric>{r?.dividendYield?.fmt ?? (r?.dividendYield?.raw != null ? `${(Number(r.dividendYield.raw) * 100).toFixed(2)}%` : '-')}</Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
      </TableContainer>

      {/* 分頁控制（底部） */}
      <HStack spacing={4} mt={6} mb={2}>
        <Button size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} isDisabled={page <= 1 || isLoading}>{t('innox/screener:pagination.prev')}</Button>
        <Text>{t('innox/screener:pagination.page', { page })}</Text>
        <Button size="sm" onClick={() => setPage((p) => p + 1)} isDisabled={isLoading || (!!total && page * Math.max(1, Math.min(500, Number(size) || 100)) >= total)}>{t('innox/screener:pagination.next')}</Button>
        <Button size="sm" variant="ghost" onClick={() => { setPage(1); }}>{t('innox/screener:pagination.backFirst')}</Button>
      </HStack>

      {/* 统计信息（移至分页下方） */}
      <HStack spacing={8} wrap="wrap" mt={3} mb={4}>
        <Box>
          <Text fontSize="sm" color="gray.500">{t('innox/screener:stats.filterResults')}</Text>
          <Heading size="md">{records.length}</Heading>
        </Box>
        <Box>
          <Text fontSize="sm" color="gray.500">{t('innox/screener:table.lastUpdate')}</Text>
          <Heading size="sm">{new Date().toLocaleTimeString()}</Heading>
        </Box>
        <Box>
          <Text fontSize="sm" color="gray.500">{t('innox/screener:statsBar.total')}</Text>
          <Heading size="sm">{total || '-'}</Heading>
        </Box>
        <Box>
          <Text fontSize="sm" color="gray.500">{t('innox/screener:statsBar.start')}</Text>
          <Heading size="sm">{Number.isFinite(start) ? start : '-'}</Heading>
        </Box>
        <Box>
          <Text fontSize="sm" color="gray.500">{t('innox/screener:statsBar.count')}</Text>
          <Heading size="sm">{Number.isFinite(returned) ? returned : '-'}</Heading>
        </Box>
      </HStack>
    </Box>
  );
};

export default ScreenerPage; 