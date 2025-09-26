'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import { Box, Heading, SimpleGrid, Text, useColorModeValue, HStack, Button, FormControl, FormLabel, Switch, Select, Input } from '@chakra-ui/react';
import PillTabs from '../_components/PillTabs';
import MiniStat from 'components/card/MiniStatistics';
import { useSearchParams } from 'next/navigation';
// LineChart removed: charts replaced by tables
import { useTranslation } from 'react-i18next';

function toHKApiSymbol(sym: string): string {
	const s = String(sym || '').toUpperCase().trim();
	const m1 = s.match(/^(\d{1,5}):HK$/);
	if (m1) return `${String(parseInt(m1[1], 10))}.HK`;
	const m2 = s.match(/^HK[\.|:](\d{1,5})$/);
	if (m2) return `${String(parseInt(m2[1], 10))}.HK`;
	const m3 = s.match(/^(0*\d{1,5})(?:\.HK)?$/);
	if (m3) return `${String(parseInt(m3[1], 10))}.HK`;
	return s.replace(':HK', '.HK');
}

// Add local SectionTitle (copied style from overview)
function SectionTitle(props: { title: string; mb?: number | string }) {
	const barColor = useColorModeValue('brand.500', 'brand.400');
	return (
		<HStack align="center" spacing={2} mb={props.mb ?? 3}>
			<Box w="8px" h="18px" borderRadius="4px" bg={barColor} />
			<Heading size="sm">{props.title}</Heading>
		</HStack>
	);
}

export default function FinancialsPage() {
	const { t } = useTranslation();
	const spHook = useSearchParams();
	const [symbol, setSymbol] = useState<string>('0700:HK');
	const [data, setData] = useState<any | null>(null);
	const [view, setView] = useState<'overview'|'income'|'balance'|'cashflow'|'valuation'>('overview');
	const [period, setPeriod] = useState<'annual'|'quarterly'>('annual');
	const [statement, setStatement] = useState<'income'|'balance'|'cashflow'|'ratios'|'kpis'>('income');
	const [reverse, setReverse] = useState<boolean>(false);
	const [query, setQuery] = useState<string>('');
	const [commonSize, setCommonSize] = useState<boolean>(false);
	const [multiplier, setMultiplier] = useState<'Auto'|'Raw'|'K'|'M'|'B'>('Auto');
	const border = useColorModeValue('gray.200', 'whiteAlpha.200');
	const headBg = useColorModeValue('gray.50', 'whiteAlpha.100');
	const textSecondary = useColorModeValue('gray.500', 'secondaryGray.500');
	const cellBg = useColorModeValue('white', 'navy.800');
	const stripeBg = useColorModeValue('gray.50', 'whiteAlpha.50');
	const sectionBg = useColorModeValue('gray.100','whiteAlpha.200');
	const shadowGradientLeft = useColorModeValue('linear(to-r, rgba(0,0,0,0.1), transparent)','linear(to-r, rgba(255,255,255,0.12), transparent)');
	const shadowGradientRight = useColorModeValue('linear(to-l, rgba(0,0,0,0.1), transparent)','linear(to-l, rgba(255,255,255,0.12), transparent)');
	const headerTextProps = { fontSize: 'sm', fontWeight: '700', whiteSpace: 'nowrap' as const, overflow: 'hidden', textOverflow: 'ellipsis' };
	const cellTextProps = { fontSize: 'sm', whiteSpace: 'nowrap' as const, overflow: 'hidden', textOverflow: 'ellipsis' };
	const [stickyFirst, setStickyFirst] = useState<boolean>(true);
	const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
	const containerRef = useRef<HTMLDivElement | null>(null);
	const [shadowLeft, setShadowLeft] = useState<boolean>(false);
	const [shadowRight, setShadowRight] = useState<boolean>(false);
	const [mcSeries, setMcSeries] = useState<any[] | null>(null);
	const [valuationRows, setValuationRows] = useState<any[] | null>(null);
	const [valPeriod, setValPeriod] = useState<'quarterly'|'ttm'|'both'>('ttm');
	const [selectedCols, setSelectedCols] = useState<string[] | null>(null);
	const [valSelectedMetrics, setValSelectedMetrics] = useState<string[] | null>(null);
	const [showValMetricSelector, setShowValMetricSelector] = useState<boolean>(false);
	// 请求去重/取消/防抖
	const inflight = useRef<Record<string, Promise<Response>>>({});
	const lastKeyRef = useRef<string>('');
	const debounceTick = useRef<any>(null);
	const [reqReady, setReqReady] = useState<number>(0);
	const summaryCtrl = useRef<AbortController | null>(null);
	const timeseriesCtrl = useRef<AbortController | null>(null);
	const valuationCtrl = useRef<AbortController | null>(null);
	const mcCtrl = useRef<AbortController | null>(null);

	// 從 URL 讀取 symbol（支持 3690.HK / 3690:HK / HK:3690）
	useEffect(() => {
		try {
			const qSym = spHook.get('symbol');
			if (qSym && qSym !== symbol) {
				setData(null);
				setValuationRows(null);
				setSymbol(qSym);
			}
		} catch {}
	}, [spHook]);

	function fetchOnce(url: string, ctrl?: AbortController) {
		if (inflight.current[url]) return inflight.current[url];
		const p = fetch(url, { signal: ctrl?.signal as any, cache: 'no-store' }).finally(() => {
			delete inflight.current[url];
		});
		inflight.current[url] = p; return p;
	}

	// 统一防抖：symbol/period/statement/view 改变后 200ms 再触发请求
	useEffect(() => {
		if (debounceTick.current) clearTimeout(debounceTick.current);
		debounceTick.current = setTimeout(() => setReqReady((x) => x + 1), 200);
		return () => { if (debounceTick.current) clearTimeout(debounceTick.current); };
	}, [symbol, period, statement, view]);

	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				// last-key guard to避免严格模式重复/无差别触发
				const key = `${symbol}|${period}|${statement}|${view}|summary`;
				if (key === lastKeyRef.current) return; // 同一轮已处理
				lastKeyRef.current = key;
				// cancel previous
				summaryCtrl.current?.abort();
				summaryCtrl.current = new AbortController();
				// Try upstream summary first for income; fallback to existing timeseries endpoint for other statements
				if (view === 'overview' || statement === 'income') {
					const r1 = await fetchOnce(`/api/innox/upstream/financials/summary?symbol=${encodeURIComponent(symbol)}`, summaryCtrl.current!);
					const j1 = await r1.json().catch(() => null);
					if (!aborted && j1?.success) {
						const raw = j1.data || {};
						const rows = (period === 'annual' ? raw.income : raw.income_q) || [];
						const cols = rows.map((it: any) => (it.period_end ? String(it.period_end).slice(0, 10) : ''));
						const mapped = {
							columns: cols,
							rows: [
								{ label: 'Total Revenue', values: rows.map((it: any) => it.totalRevenue ?? null) },
								{ label: 'Net Income', values: rows.map((it: any) => it.netIncome ?? null) },
							],
						};
						setData(mapped);
						if (view !== 'overview') return;
					}
				}
				if (view !== 'overview') {
					// cancel previous
					timeseriesCtrl.current?.abort();
					timeseriesCtrl.current = new AbortController();
					const r = await fetchOnce(`/api/innox/charting/financials/timeseries?symbol=${encodeURIComponent(toHKApiSymbol(symbol))}&period=${period}&statement=${statement}` , timeseriesCtrl.current!);
					const j = await r.json().catch(() => null);
					if (aborted) return;
					setData(j?.data || null);
				}
			} catch {}
		})();
		return () => { aborted = true; };
	}, [reqReady]);

	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				mcCtrl.current?.abort();
				mcCtrl.current = new AbortController();
				const r = await fetchOnce(`/api/innox/upstream/financials/timeseries?symbol=${encodeURIComponent(symbol)}&types=quarterlyMarketCap,trailingMarketCap&start=2023-01-01`, mcCtrl.current!);
				const j = await r.json().catch(() => null);
				if (aborted) return;
				if (j?.success) setMcSeries(Array.isArray(j?.data?.data) ? j.data.data : []);
			} catch {}
		})();
		return () => { aborted = true; };
	}, [symbol]);

	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				valuationCtrl.current?.abort();
				valuationCtrl.current = new AbortController();
				const r = await fetchOnce(`/api/innox/upstream/financials/valuation?symbol=${encodeURIComponent(symbol)}&start=2023-01-01`, valuationCtrl.current!);
				const j = await r.json().catch(() => null);
				if (aborted) return;
				if (j?.success) {
					const rows = Array.isArray(j?.data?.data) ? j.data.data : [];
					setValuationRows(rows);
					// init metric selection (all)
					const allMetrics = Array.from(new Set(rows.map((r: any) => String(r.metric)))) as string[];
					setValSelectedMetrics(allMetrics);
				}
			} catch {}
		})();
		return () => { aborted = true; };
	}, [symbol]);

	const rawColumns: any[] = Array.isArray(data?.columns) ? data.columns : (Array.isArray(data?.years) ? data.years : []);
	const rawRows: any[] = Array.isArray(data?.rows) ? data.rows : (Array.isArray(data?.items) ? data.items : []);

	const columns = useMemo(() => reverse ? [...rawColumns].reverse() : rawColumns, [rawColumns, reverse]);

	const filteredRows = useMemo(() => {
		if (!query) return rawRows;
		const q = query.toLowerCase();
		return rawRows.filter((r: any) => String(r?.label || r?.name || r?.metric || '').toLowerCase().includes(q));
	}, [rawRows, query]);

	// --- Field ordering maps (regex-based) ---
	type Row = any & { __section?: boolean; title?: string };
	interface Group { title: string; patterns: RegExp[] }
	const ORDERING: Record<string, Group[]> = {
		income: [
			{ title: 'Revenue', patterns: [/^total\s*revenue/i, /revenue/i] },
			{ title: 'Cost of Sales', patterns: [/cost\s*of\s*sales|cogs/i] },
			{ title: 'Gross Profit', patterns: [/gross\s*profit/i, /gross\s*margin/i] },
			{ title: 'Operating Expenses', patterns: [/selling|sga|r&d|research|administrative|operating\s*expenses/i] },
			{ title: 'Operating Income', patterns: [/operating\s*income|ebit/i, /operating\s*margin/i] },
			{ title: 'Other/Interest', patterns: [/interest\s*income|interest\s*expense|other\s*income/i] },
			{ title: 'Pre-Tax & Taxes', patterns: [/pre\s*-?tax|ebt/i, /income\s*tax/i] },
			{ title: 'Net Income & EPS', patterns: [/net\s*income/i, /eps\b|basic\s*eps|diluted\s*eps/i, /shares\s*outstanding/i] },
		],
		balance: [
			{ title: 'Assets', patterns: [/cash|cash\s*and\s*equivalents/i, /receivables?/i, /inventory/i, /(total\s*)?current\s*assets?/i, /(net\s*)?pp&e|property|plant|equipment/i, /(total\s*)?assets?$/i] },
			{ title: 'Liabilities', patterns: [/(total\s*)?current\s*liabilities?/i, /accounts\s*payable/i, /short\s*-?term\s*debt/i, /long\s*-?term\s*debt/i, /(total\s*)?liabilities?$/i] },
			{ title: 'Equity', patterns: [/common\s*stock/i, /retained\s*earnings/i, /(total\s*)?(shareholders'?\s*)?equity/i, /total\s*liabilities\s*&\s*equity/i] },
		],
		cashflow: [
			{ title: 'Cash From Operations', patterns: [/net\s*income/i, /depreciation|amortization/i, /stock\s*based\s*comp/i, /(net\s*)?cash\s*from\s*operating|operating\s*cash\s*flow/i] },
			{ title: 'Cash From Investing', patterns: [/capital\s*expenditures|capex/i, /acquisitions?/i, /(net\s*)?cash\s*from\s*investing/i] },
			{ title: 'Cash From Financing', patterns: [/dividends?/i, /share\s*repurchase|buyback/i, /debt\s*(issuance|repayments?)/i, /(net\s*)?cash\s*from\s*financing/i] },
			{ title: 'Ending Cash', patterns: [/net\s*change\s*in\s*cash/i, /(ending|cash\s*&\s*equivalents)\b/i] },
		],
		ratios: [
			{ title: 'Valuation', patterns: [/p\/?e|price\s*to\s*earnings|ev\/?sales|ev\/?ebitda|p\/?b|peg/i] },
			{ title: 'Margins', patterns: [/gross\s*margin|operating\s*margin|net\s*margin|ebitda\s*margin/i] },
			{ title: 'Returns', patterns: [/roe|roa|roic|roce/i] },
			{ title: 'Leverage', patterns: [/debt\s*to\s*equity|interest\s*coverage/i] },
		],
		kpis: [ { title: 'KPIs', patterns: [/segment|kpi|users|arpu|subs/i] } ],
	};

	function orderRows(rows: any[]): Row[] {
		const groups = ORDERING[statement] || [];
		const used = new Set<number>();
		const ordered: Row[] = [];
		for (const g of groups) {
			const bucket: Row[] = [];
			rows.forEach((r, idx) => {
				if (used.has(idx)) return;
				const label = String(r?.label || r?.name || r?.metric || '');
				if (g.patterns.some((re) => re.test(label))) { bucket.push(r as Row); used.add(idx); }
			});
			if (bucket.length) {
				ordered.push({ __section: true, title: g.title } as Row);
				ordered.push(...bucket);
			}
		}
		const remaining = rows.filter((_, i) => !used.has(i));
		if (remaining.length) {
			ordered.push({ __section: true, title: 'Other' } as Row);
			ordered.push(...remaining as Row[]);
		}
		return ordered;
	}

	const displayRows: Row[] = useMemo(() => orderRows(filteredRows), [filteredRows, statement]);

	function num(v: any): number | null {
		if (v == null) return null;
		if (typeof v === 'number') return v;
		if (typeof v === 'string') {
			const n = Number(v.replace(/[\,\s]/g, ''));
			return Number.isFinite(n) ? n : null;
		}
		if (typeof v === 'object' && v.raw != null) {
			const n = Number(v.raw);
			return Number.isFinite(n) ? n : null;
		}
		return null;
	}

	function chooseUnit(n: number): 'K'|'M'|'B'|'T'|null {
		const abs = Math.abs(n);
		if (abs >= 1e12) return 'T';
		if (abs >= 1e9) return 'B';
		if (abs >= 1e6) return 'M';
		if (abs >= 1e3) return 'K';
		return null;
	}

	function applyMultiplier(n: number): string {
		if (!Number.isFinite(n)) return '--';
		switch (multiplier) {
			case 'Auto': {
				const u = chooseUnit(n);
				if (!u) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
				return formatWithUnit(n, u, 2);
			}
			case 'K': return formatWithUnit(n, 'K');
			case 'M': return formatWithUnit(n, 'M');
			case 'B': return formatWithUnit(n, 'B');
			default: return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
		}
	}

	function commonSizeBaseRegex(): RegExp | null {
		if (!commonSize) return null;
		switch (statement) {
			case 'income': return /^total\s*revenue|revenue/i;
			case 'balance': return /(total\s*)?assets$/i;
			case 'cashflow': return /(net\s*)?cash\s*from\s*operating|operating\s*cash\s*flow/i;
			default: return null;
		}
	}

	// Human-readable formatting
	function formatAbbr(n?: number | null, digits = 2) {
		if (n == null || !Number.isFinite(Number(n))) return '--';
		const v = Number(n);
		const abs = Math.abs(v);
		const sign = v < 0 ? '-' : '';
		const fmt = (x: number, unit = '') => `${sign}${x.toFixed(digits)}${unit}`;
		if (abs >= 1e12) return fmt(abs / 1e12, 'T');
		if (abs >= 1e9) return fmt(abs / 1e9, 'B');
		if (abs >= 1e6) return fmt(abs / 1e6, 'M');
		if (abs >= 1e3) return fmt(abs / 1e3, 'K');
		return fmt(abs, '');
	}
	function formatNumHR(n?: number | null, digits = 2) {
		if (n == null || !Number.isFinite(Number(n))) return '--';
		return Number(n).toLocaleString(undefined, { maximumFractionDigits: digits });
	}

	function formatWithUnit(n: number, unit: 'K'|'M'|'B'|'T', digits=2): string {
		const map = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 } as const;
		const val = n / map[unit];
		return `${val.toFixed(digits)}${unit}`;
	}

	function formatCell(v: any, headerLabel?: any, base?: number | null): string {
		if (commonSize && base != null && (statement === 'income' || statement === 'balance' || statement === 'cashflow')) {
			const n = num(v);
			if (n == null || base === 0) return '--';
			return `${((n / base) * 100).toFixed(2)}%`;
		}
		if (v?.fmt) return String(v.fmt);
		const n = num(v);
		if (n == null) return typeof v === 'string' ? v : '--';
		return applyMultiplier(n);
	}

	function renderHeaderLabel(c: any): string {
		const label = String(c?.label || c);
		return /LTM/i.test(label) ? `${label} • LTM` : label;
	}

	// 列选择状态持久化
	useEffect(() => {
		try { if (selectedCols) localStorage.setItem('fin_cols', JSON.stringify(selectedCols)); } catch {}
	}, [selectedCols]);

	function exportCsv() {
		const colsForExport = columns.map((c: any) => renderHeaderLabel(c));
		const head = ['Metric', ...colsForExport];
		const lines = [head.join(',')];
		displayRows.forEach((r: Row) => {
			if (r.__section) return;
			const values: any[] = (r?.values || (r as any)?.data || []);
			const ordered = reverse ? [...values].reverse() : values;
			const baseRe = commonSizeBaseRegex();
			const baseRow = baseRe ? displayRows.find((x: any) => !x.__section && baseRe.test(String((x as any)?.label || ''))) : null;
			const baseVals = baseRow ? (reverse ? [...((baseRow as any).values||(baseRow as any).data||[])].reverse() : ((baseRow as any).values||(baseRow as any).data||[])) : [];
			const row = [String((r as any)?.label || (r as any)?.name || (r as any)?.metric || '--'), ...ordered.map((v: any, idx: number) => formatCell(v, columns[idx], num(baseVals[idx])) )];
			lines.push(row.join(','));
		});
		const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `financials_${symbol}_${statement}_${period}.csv`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	}

	function exportValuationCsv() {
		const rows = valuationRows || [];
		const filtered = rows.filter((r: any) => valPeriod === 'ttm' ? String(r?.period_type).toUpperCase()==='TTM' : String(r?.period_type).toUpperCase()==='3M');
		const head = [t('innox/charting:common.date','Date'), t('innox/charting:common.metric','Metric'), t('innox/charting:common.value','Value')];
		const lines = [head.join(',')];
		filtered.forEach((r: any) => lines.push([r.date?.slice(0,10)||'', r.metric||'', r.value_fmt || r.value || ''].join(',')));
		const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `valuation_${symbol}_${valPeriod}.csv`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	}

	function handleScroll() {
		const el = containerRef.current;
		if (!el) return;
		setShadowLeft(el.scrollLeft > 0);
		setShadowRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
	}

	useEffect(() => { handleScroll(); }, [columns, displayRows, stickyFirst]);

	return (
		<Box>
			{false && (
				<PillTabs
					items={[
						{ key: 'overview', label: t('innox/charting:financials.tabs.overview') },
						{ key: 'income', label: t('innox/charting:financials.tabs.income') },
						{ key: 'balance', label: t('innox/charting:financials.tabs.balance') },
						{ key: 'cashflow', label: t('innox/charting:financials.tabs.cashflow') },
						{ key: 'valuation', label: t('innox/charting:financials.tabs.valuation') },
					]}
					activeKey={view}
					onChangeAction={(k) => {
						setView(k as any);
						if (k === 'income') setStatement('income');
						if (k === 'balance') setStatement('balance');
						if (k === 'cashflow') setStatement('cashflow');
					}}
				/>
			)}
			{false && view !== 'overview' && (
			<HStack spacing={3} mt={3} mb={3} flexWrap="wrap">
				<HStack>
					<Button size="sm" variant={period==='annual'?'solid':'ghost'} onClick={() => setPeriod('annual')}>{t('innox/charting:financials.annual')}</Button>
					<Button size="sm" variant={period==='quarterly'?'solid':'ghost'} onClick={() => setPeriod('quarterly')}>{t('innox/charting:financials.quarterly')}</Button>
				</HStack>
				<FormControl display="flex" alignItems="center" width="auto">
					<FormLabel mb="0" fontSize="sm">{t('innox/charting:financials.reverseDate')}</FormLabel>
					<Switch isChecked={reverse} onChange={(e) => setReverse(e.target.checked)} />
				</FormControl>
				<FormControl display="flex" alignItems="center" width="auto">
					<FormLabel mb="0" fontSize="sm">{t('innox/charting:financials.commonSize')}</FormLabel>
					<Switch isChecked={commonSize} onChange={(e) => setCommonSize(e.target.checked)} />
				</FormControl>
				<FormControl display="flex" alignItems="center" width="auto">
					<FormLabel mb="0" fontSize="sm">{t('innox/charting:financials.stickyFirst')}</FormLabel>
					<Switch isChecked={stickyFirst} onChange={(e) => setStickyFirst(e.target.checked)} />
				</FormControl>
				<HStack>
					<Select size="sm" value={multiplier} onChange={(e) => setMultiplier(e.target.value as any)}>
						<option value="Auto">{t('innox/charting:financials.multiplier.auto')}</option>
						<option value="Raw">{t('innox/charting:financials.multiplier.raw')}</option>
						<option value="K">K</option>
						<option value="M">M</option>
						<option value="B">B</option>
					</Select>
					<Input size="sm" placeholder={t('innox/charting:financials.searchPlaceholder')} value={query} onChange={(e) => setQuery(e.target.value)} maxW="220px" />
					<Button size="sm" onClick={exportCsv}>{t('innox/charting:financials.exportCsv')}</Button>
				</HStack>
			</HStack>
			)}

			{view === 'overview' && (
				<Box>
					<SectionTitle title={t('innox/charting:financials.keyMetrics')} />
					{(() => {
						const revenueVals: any[] = data?.rows?.[0]?.values || [];
						const revenueLast = revenueVals.length ? revenueVals[revenueVals.length-1] : null;
						const revenueVal = revenueLast != null ? formatAbbr(Number(revenueLast)) : '--';
						const netVals: any[] = data?.rows?.[1]?.values || [];
						const netLast = netVals.length ? netVals[netVals.length-1] : null;
						const netVal = netLast != null ? formatAbbr(Number(netLast)) : '--';
						const latest = (metric: string) => {
							const candidates: string[] = (() => {
								if (metric === 'quarterlyMarketCap') return ['quarterlyMarketCap', 'marketCap', 'trailingMarketCap'];
								if (metric === 'quarterlyEnterpriseValue') return ['quarterlyEnterpriseValue', 'enterpriseValue', 'trailingEnterpriseValue', 'ev'];
								return [metric];
							})();
							// 優先從 valuationRows 取
							for (const k of candidates) {
								const rows = (valuationRows || []).filter((r: any) => String(r.metric) === k);
								if (rows.length) {
									const last = rows[rows.length - 1];
									return String(last?.value_fmt || formatAbbr(Number(last?.value)));
								}
							}
							// 市值再退回到 timeseries
							if (metric === 'quarterlyMarketCap') {
								const rows = (mcSeries || []).filter((r: any) => /quarterlyMarketCap|trailingMarketCap/.test(String(r.metric)));
								if (rows.length) {
									const last = rows[rows.length - 1];
									const v = Number(last?.value);
									return Number.isFinite(v) ? formatAbbr(v) : '--';
								}
							}
							return '--';
						};
													return (
								<SimpleGrid columns={{ base: 1, lg: 3 }} spacing={{ base: 4, md: 5 }} alignItems="stretch">
									{/* 左側：收入卡（跨兩行） */}
									<Box gridRow={{ base: 'auto', lg: '1 / span 2' }} gridColumn={{ base: 'auto', lg: '1 / 2' }} h="100%" bg="white" border="1px solid" borderColor="#DDC9F3" borderRadius="20px" p="15px 20px" position="relative">
										<Text color="#8929F9" fontWeight="500" fontSize="24px" lineHeight="14px">{t('innox/charting:financials.revenueANQ')}</Text>
										<Text color="#1B2559" fontWeight="700" fontSize={{ base: '32px', md: '36px' }} lineHeight="36px" position="absolute" bottom="15px">{revenueVal}</Text>
									</Box>
									{/* 右側：第一行三張卡 */}
									<Box bg="white" border="1px solid" borderColor="#DDC9F3" borderRadius="20px" p="15px 20px">
										<Text color="#8929F9" fontWeight="500" fontSize="14px" lineHeight="14px" mb={1}>{t('innox/charting:financials.netIncomeANQ')}</Text>
										<Text color="#1B2559" fontWeight="600" fontSize="24px" lineHeight="36px">{netVal}</Text>
									</Box>
									{[
										{ key: 'quarterlyMarketCap', label: t('innox/charting:financials.marketCap') },
										{ key: 'trailingPeRatio', label: t('innox/charting:financials.peTTM') },
									].map((m) => (
										<Box key={m.key} bg="white" border="1px solid" borderColor="#DDC9F3" borderRadius="20px" p="15px 20px">
											<Text color="#8929F9" fontWeight="500" fontSize="14px" lineHeight="14px" mb={1}>{m.label}</Text>
											<Text color="#1B2559" fontWeight="600" fontSize="24px" lineHeight="36px">{latest(m.key)}</Text>
										</Box>
									))}
									{/* 右側：第二行四張卡 */}
									{[
										{ key: 'quarterlyEnterpriseValue', label: t('innox/charting:financials.enterpriseValue') },
										{ key: 'trailingForwardPeRatio', label: t('innox/charting:financials.forwardPE') },
										{ key: 'trailingPegRatio', label: t('innox/charting:financials.pegTTM') },
										{ key: 'trailingPsRatio', label: t('innox/charting:financials.psTTM') },
										{ key: 'trailingPbRatio', label: t('innox/charting:financials.pbTTM') },
										{ key: 'trailingEnterprisesValueEBITDARatio', label: t('innox/charting:financials.evEbitdaTTM') },
										{ key: 'trailingEnterprisesValueRevenueRatio', label: t('innox/charting:financials.evRevenueTTM') },
									].map((m) => (
										<Box key={m.key} bg="white" border="1px solid" borderColor="#DDC9F3" borderRadius="20px" p="15px 20px">
											<Text color="#8929F9" fontWeight="500" fontSize="14px" lineHeight="14px" mb={1}>{m.label}</Text>
											<Text color="#1B2559" fontWeight="600" fontSize="24px" lineHeight="36px">{latest(m.key)}</Text>
										</Box>
									))}
								</SimpleGrid>
							);
					})()}
				</Box>
			)}

			{false && view === 'valuation' && (
				<Box mt={4}>
					<HStack justify="space-between" mb={2}>
						<Text fontSize="sm" fontWeight="600">{t('innox/charting:tabs.valuation')}</Text>
						<HStack>
							<Button size="sm" variant={valPeriod==='ttm'?'solid':'ghost'} onClick={() => setValPeriod('ttm')}>{t('innox/charting:valuation.ttm')}</Button>
							<Button size="sm" variant={valPeriod==='quarterly'?'solid':'ghost'} onClick={() => setValPeriod('quarterly')}>{t('innox/charting:valuation.quarterly')}</Button>
							<Button size="sm" variant={valPeriod==='both'?'solid':'ghost'} onClick={() => setValPeriod('both')}>{t('innox/charting:valuation.both')}</Button>
							<Button size="sm" onClick={exportValuationCsv}>{t('innox/charting:valuation.exportCsv')}</Button>
						</HStack>
					</HStack>
					{/* Metric selector (collapsible) */}
					{(() => {
						const allMetrics = Array.from(new Set((valuationRows||[]).map((r: any) => String(r.metric))));
						if (!allMetrics.length) return null;
						const label = (m: string) => t(`innox/charting:valuation.metrics.${m}`, m);
						return (
							<Box mb={3}>
								<HStack justify="space-between" mb={2}>
									<Text fontSize="sm" color={textSecondary}>{t('innox/charting:valuation.metricsLabel')}</Text>
									<Button size="xs" variant="ghost" onClick={() => setShowValMetricSelector((v)=>!v)}>
										{showValMetricSelector ? t('innox/charting:valuation.hideSelector') : t('innox/charting:valuation.showSelector')} · {(valSelectedMetrics?.length||allMetrics.length)}/{allMetrics.length}
									</Button>
								</HStack>
								{showValMetricSelector && (
								<Box overflowX="auto">
								<HStack spacing={2} flexWrap="nowrap">
									<Button size="xs" variant="outline" onClick={() => setValSelectedMetrics(allMetrics)}>{t('innox/charting:valuation.selectAll')}</Button>
									<Button size="xs" variant="outline" onClick={() => setValSelectedMetrics([])}>{t('innox/charting:valuation.clearAll')}</Button>
									{(allMetrics).map((m) => (
										<Button key={m} size="xs" variant={valSelectedMetrics?.includes(m)?'solid':'ghost'} onClick={() => {
											setValSelectedMetrics((prev) => {
												const p = prev || [];
												return p.includes(m) ? p.filter(x=>x!==m) : [...p, m];
											});
										}}>{label(m)}</Button>
									))}
								</HStack>
								</Box>
								)}
							</Box>
						);
					})()}
					{(() => {
						const label = (m: string) => t(`innox/charting:valuation.metrics.${m}`, m);
						const renderTable = (periodLabel: '3M'|'TTM', title?: string) => {
							const rows = (valuationRows || []).filter((r: any) => String(r?.period_type).toUpperCase()===periodLabel);
							if (!rows.length) return null;
							const byDate: Record<string, Record<string, any>> = {};
							const metricsAll = Array.from(new Set(rows.map((r: any) => String(r.metric))));
							const metrics = (valSelectedMetrics || metricsAll).filter((m) => metricsAll.includes(m));
							rows.forEach((r: any) => {
								const d = String(r.date).slice(0,10);
								(byDate[d] ||= {});
								byDate[d][String(r.metric)] = r;
							});
							const dates = Object.keys(byDate).sort();
							return (
								<Box mt={title?2:0}>
									{title && <Heading size="xs" mb={2}>{title}</Heading>}
									<Box borderWidth="1px" borderColor={border} borderRadius="md" overflowX="auto" position="relative">
										<SimpleGrid columns={(metrics.length || 0) + 1} minW="1024px">
											<Box px={3} py={2} bg={headBg} position={'sticky'} top={0} zIndex={1}><Text {...headerTextProps}>{t('innox/charting:common.date','Date')}</Text></Box>
											{metrics.map((m) => (
												<Box key={m} px={3} py={2} bg={headBg} position={'sticky'} top={0} zIndex={1}><Text {...headerTextProps}>{label(m)}</Text></Box>
											))}
											{dates.map((d, i) => {
												const rowBg = (i % 2 === 0) ? cellBg : stripeBg;
												return (
													<Box key={d} display="contents">
														<Box px={3} py={2} borderTopWidth="1px" borderColor={border} bg={rowBg}><Text {...cellTextProps}>{d}</Text></Box>
														{metrics.map((m, j) => {
															const rec = byDate[d][m];
															const val = rec?.value_fmt ?? (Number.isFinite(Number(rec?.value)) ? formatAbbr(Number(rec?.value)) : '--');
															return (
																<Box key={`${d}-${m}-${j}`} px={3} py={2} borderTopWidth="1px" borderColor={border} bg={rowBg}>
																	<Text {...cellTextProps}>{val}</Text>
																</Box>
															);
														})}
												</Box>
											);
											})}
										</SimpleGrid>
									</Box>
								</Box>
							);
						}
						if (valPeriod === 'both') {
							return (
								<>
									{renderTable('3M', t('innox/charting:valuation.quarterly'))}
									{renderTable('TTM', t('innox/charting:valuation.ttm'))}
								</>
							);
						}
						const periodLabel = valPeriod === 'quarterly' ? '3M' : 'TTM';
						return renderTable(periodLabel);
					})()}
				</Box>
			)}

			{false && view !== 'overview' && view !== 'valuation' && (
			<Box borderWidth="1px" borderColor={border} borderRadius="md" overflowX="auto" position="relative" ref={containerRef} onScroll={handleScroll}>
				{/* Scroll shadows */}
				{shadowLeft && <Box position="sticky" left={0} top={0} bottom={0} w="10px" bgGradient={shadowGradientLeft} zIndex={2} pointerEvents="none" />}
				{shadowRight && <Box position="sticky" right={0} top={0} bottom={0} w="10px" bgGradient={shadowGradientRight} zIndex={2} pointerEvents="none" />}
				<SimpleGrid columns={(columns.length || 1) + 1} minW="1024px">
					{/* Header first row */}
					<Box px={3} py={2} bg={headBg} fontWeight="700" position={'sticky'} top={0} zIndex={1} left={stickyFirst? 0: undefined}>{t('innox/charting:financials.headerMetric')}</Box>
					{(columns || []).map((c: any, idx: number) => (
						<Box key={idx} px={3} py={2} bg={headBg} fontWeight="700" position={'sticky'} top={0} zIndex={1}>{renderHeaderLabel(c)}</Box>
					))}
					{(() => {
						let lastCollapsed = false;
						let rowIndex = 0;
						return (displayRows || []).map((r: Row, i: number) => {
							if (r.__section) {
								const isCol = !!collapsed[r.title!];
								lastCollapsed = isCol;
								return (
									<Box key={`sec-${i}`} display="contents">
										<Box px={3} py={2} bg={sectionBg} fontWeight="700" borderTopWidth="1px" borderColor={border} cursor="pointer" onClick={() => setCollapsed((s) => ({ ...s, [r.title!]: !s[r.title!] }))} position={stickyFirst? 'sticky': undefined} left={stickyFirst? 0: undefined} zIndex={1}>
											{r.title} {isCol ? t('innox/charting:financials.collapsed') : t('innox/charting:financials.expanded')}
										</Box>
										{columns.map((_, j) => (<Box key={`sec-${i}-${j}`} px={3} py={2} bg={sectionBg} />))}
									</Box>
								);
							}
							if (lastCollapsed) return null;
							const values: any[] = (r?.values || (r as any)?.data || []);
							const orderedVals = reverse ? [...values].reverse() : values;
							const baseRe = commonSizeBaseRegex();
							const baseRow = baseRe ? displayRows.find((x: any) => !x.__section && baseRe.test(String((x as any)?.label || ''))) : null;
							const baseVals = baseRow ? (reverse ? [...((baseRow as any).values||(baseRow as any).data||[])].reverse() : ((baseRow as any).values||(baseRow as any).data||[])) : [];
							const rowBg = (rowIndex++ % 2 === 0) ? cellBg : stripeBg;
							return (
								<Box key={i} display="contents">
									<Box px={3} py={2} borderTopWidth="1px" borderColor={border} bg={rowBg} position={stickyFirst? 'sticky': undefined} left={stickyFirst? 0: undefined}>
										{String((r as any)?.label || (r as any)?.name || (r as any)?.metric || '--')}
									</Box>
									{(orderedVals).map((v: any, j: number) => (
										<Box key={j} px={3} py={2} borderTopWidth="1px" borderColor={border} bg={rowBg}>
											<Text fontSize="sm">{formatCell(v, columns[j], num(baseVals[j]))}</Text>
										</Box>
									))}
								</Box>
							);
						});
					})()}
				</SimpleGrid>
			</Box>
			)}
			{false && Array.isArray(mcSeries) && mcSeries.length > 0 && (
				<Box mt={3} borderWidth="1px" borderColor={border} borderRadius="md" p={3}>
					<Heading size="xs" mb={2}>{t('innox/charting:financials.marketCapTimeseries')}</Heading>
					{/* Table instead of chart */}
					{(() => {
						const rows = mcSeries || [];
						const metrics = Array.from(new Set(rows.map((r: any) => String(r.metric))));
						const byDate: Record<string, Record<string, any>> = {};
						rows.forEach((r: any) => {
							const d = String(r.date).slice(0,10);
							(byDate[d] ||= {});
							byDate[d][String(r.metric)] = r;
						});
						const dates = Object.keys(byDate).sort();
						return (
							<Box borderWidth="1px" borderColor={border} borderRadius="md" overflowX="auto" position="relative">
								<SimpleGrid columns={(metrics.length || 0) + 1} minW="768px">
									<Box px={3} py={2} bg={headBg} fontWeight="700" position={'sticky'} top={0} zIndex={1}>{t('innox/charting:common.date','Date')}</Box>
									{metrics.map((m) => (
										<Box key={m} px={3} py={2} bg={headBg} fontWeight="700" position={'sticky'} top={0} zIndex={1}>{t(`innox/charting:valuation.metrics.${m}`, m)}</Box>
									))}
									{dates.map((d, i) => {
										const rowBg = (i % 2 === 0) ? cellBg : stripeBg;
										return (
											<Box key={d} display="contents">
												<Box px={3} py={2} borderTopWidth="1px" borderColor={border} bg={rowBg}>{d}</Box>
												{metrics.map((m, j) => {
													const rec = byDate[d][m];
													const val = Number.isFinite(Number(rec?.value)) ? formatAbbr(Number(rec?.value)) : '--';
													return (
														<Box key={`${d}-${m}-${j}`} px={3} py={2} borderTopWidth="1px" borderColor={border} bg={rowBg}>
															<Text fontSize="sm">{val}</Text>
														</Box>
													);
												})}
										</Box>
									);
								})}
							</SimpleGrid>
						</Box>
					);
					})()}
				</Box>
			)}
			{false && <Text color={textSecondary} fontSize="xs" mt={2}>{t('innox/charting:financials.note')}</Text>}
		</Box>
	);
} 