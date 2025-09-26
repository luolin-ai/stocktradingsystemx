"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Flex, Heading, Text, HStack, Badge, InputGroup, InputLeftElement, Icon, Input, Select, Button, useColorModeValue } from '@chakra-ui/react';
import { MdSearch } from 'react-icons/md';
import { useRouter, useSearchParams } from 'next/navigation';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';

interface SuggestionItem {
	symbol: string;
	name?: string;
	exchange?: string;
	sector?: string;
	industry?: string;
}

function pushRecentSymbol(sym: string) {
	try {
		const key = 'innox_recent_symbols';
		const raw = localStorage.getItem(key);
		let list: { symbol: string; ts: number }[] = [];
		if (raw) {
			try { const j = JSON.parse(raw); if (Array.isArray(j)) list = j; } catch {}
		}
		const now = Date.now();
		list = [{ symbol: sym, ts: now }, ...list.filter((it) => it.symbol !== sym)]
			.sort((a, b) => b.ts - a.ts)
			.slice(0, 20);
		localStorage.setItem(key, JSON.stringify(list));
	} catch {}
}

function padHKTicker(raw: string) {
	const digits = raw.replace(/[^0-9]/g, '');
	if (!digits) return raw;
	return digits; // 不再補零，直接返回原始數字
}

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

export default function HeaderBar() {
	const router = useRouter();
	const sp = useSearchParams();
	const pathname = usePathname();
	const { t } = useTranslation();
	const [symbolInput, setSymbolInput] = useState<string>(sp.get('symbol') || '0700:HK');
	const [selectedSymbol, setSelectedSymbol] = useState<string>(sp.get('symbol') || '0700:HK');
	const [selectedName, setSelectedName] = useState<string>('');
	const [market, setMarket] = useState<'auto' | 'us' | 'hk'>('auto');
	const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
	const [isSuggestOpen, setIsSuggestOpen] = useState<boolean>(false);
	const [isSearching, setIsSearching] = useState<boolean>(false);
	const [highlightIndex, setHighlightIndex] = useState<number>(-1);
	const [livePrice, setLivePrice] = useState<number | null>(null);
	const [liveChange, setLiveChange] = useState<number | null>(null);
	const [liveChangePct, setLiveChangePct] = useState<number | null>(null);
	const [currency, setCurrency] = useState<string>('');
	const [marketState, setMarketState] = useState<string>('');
	const [postPrice, setPostPrice] = useState<number | null>(null);
	const [postChg, setPostChg] = useState<number | null>(null);
	const [postChgPct, setPostChgPct] = useState<number | null>(null);
	const [postTime, setPostTime] = useState<number | null>(null);
	const [ovnPrice, setOvnPrice] = useState<number | null>(null);
	const [ovnChg, setOvnChg] = useState<number | null>(null);
	const [ovnChgPct, setOvnChgPct] = useState<number | null>(null);
	const [ovnTime, setOvnTime] = useState<number | null>(null);

	const textSecondary = useColorModeValue('gray.500', 'secondaryGray.500');
	const dropdownBg = useColorModeValue('white', 'navy.900');
	const dropdownBorder = useColorModeValue('gray.200', 'whiteAlpha.200');

	const normalizeSymbol = (input: string): string => {
		const q = input.trim().toUpperCase();
		if (!q) return '';
		if (/^[A-Z0-9\.]+:[A-Z\.]+$/.test(q)) return q;
		const hkDot = q.match(/^HK[\.|:](\d{1,5})$/);
		if (hkDot) return `${padHKTicker(hkDot[1])}:HK`;
		const usColon = q.match(/^US:(.+)$/);
		if (usColon) return usColon[1];
		switch (market) {
			case 'hk': {
				if (/^\d{1,5}$/.test(q)) return `${padHKTicker(q)}:HK`;
				return q.endsWith(':HK') ? q : `${q}:HK`;
			}
			case 'us': {
				return q.replace(/:.*/, '');
			}
			default: {
				if (/^\d{1,5}$/.test(q)) return `${padHKTicker(q)}:HK`;
				return q;
			}
		}
	};

	useEffect(() => {
		const urlSymbol = sp.get('symbol') || '0700:HK';
		setSelectedSymbol(urlSymbol);
		setSymbolInput(urlSymbol);
		// note: selectedName/live metrics will refresh via the other effect depending on selectedSymbol
	}, [sp]);

	useEffect(() => {
		let aborted = false;
		(async () => {
			try {
				if (!selectedSymbol) return;
				setSelectedName(selectedSymbol);
				// 先并发请求 instrument，尽快显示公司名；随后 overview 覆盖完整信息
				fetch(`/api/innox/charting/instrument?symbol=${encodeURIComponent(toHKApiSymbol(selectedSymbol))}`, { cache: 'no-store' })
					.then(r=>r.json().catch(()=>null))
					.then(inst=>{ if (aborted) return; const nm = String(inst?.data?.name||'').trim(); if(nm) setSelectedName(nm); })
					.catch(()=>{});
				const applyOverview = (payload: any) => {
					if (aborted || !payload) return;
					const d = payload.data || {};
					const priceObj = d.price || {};
					const company = d.company || {};
					const nm = company.longName || company.shortName || priceObj.longName || priceObj.shortName || '';
					if (nm) setSelectedName(String(nm));
					const p = Number(priceObj?.regularMarketPrice?.raw ?? priceObj?.regularMarketPrice);
					if (Number.isFinite(p)) setLivePrice(p);
					const dc = Number(priceObj?.regularMarketChange?.raw ?? priceObj?.regularMarketChange);
					if (Number.isFinite(dc)) setLiveChange(dc);
					const dp = Number(priceObj?.regularMarketChangePercent?.raw ?? priceObj?.regularMarketChangePercent);
					if (Number.isFinite(dp)) { const pct = Math.abs(dp) <= 1 ? dp * 100 : dp; setLiveChangePct(pct); }
					else { setLiveChangePct(null); }
					const cs = company.currencySymbol || priceObj.currencySymbol || company.currency || priceObj.currency || '';
					if (cs) setCurrency(String(cs));
					setMarketState(String(priceObj?.marketState || ''));
					const ppm = Number(priceObj?.postMarketPrice?.raw ?? priceObj?.postMarketPrice);
					setPostPrice(Number.isFinite(ppm) ? ppm : null);
					const pmc = Number(priceObj?.postMarketChange?.raw ?? priceObj?.postMarketChange);
					setPostChg(Number.isFinite(pmc) ? pmc : null);
					const pmcp = Number(priceObj?.postMarketChangePercent?.raw ?? priceObj?.postMarketChangePercent);
					setPostChgPct(Number.isFinite(pmcp) ? (Math.abs(pmcp) <= 1 ? pmcp * 100 : pmcp) : null);
					setPostTime(Number.isFinite(Number(priceObj?.postMarketTime)) ? Number(priceObj?.postMarketTime) : null);
					const ovp = Number(priceObj?.overnightMarketPrice?.raw ?? priceObj?.overnightMarketPrice);
					setOvnPrice(Number.isFinite(ovp) ? ovp : null);
					const ovc = Number(priceObj?.overnightMarketChange?.raw ?? priceObj?.overnightMarketChange);
					setOvnChg(Number.isFinite(ovc) ? ovc : null);
					const ovcp = Number(priceObj?.overnightMarketChangePercent?.raw ?? priceObj?.overnightMarketChangePercent);
					setOvnChgPct(Number.isFinite(ovcp) ? (Math.abs(ovcp) <= 1 ? ovcp * 100 : ovcp) : null);
					setOvnTime(Number.isFinite(Number(priceObj?.overnightMarketTime)) ? Number(priceObj?.overnightMarketTime) : null);
				};
				// 两路并发：谁先返回就先渲染，另一条返回后再覆盖
				const p1 = fetch(`/api/innox/upstream/overview?symbol=${encodeURIComponent(selectedSymbol)}&modules=price,summaryProfile,assetProfile`, { cache: 'no-store' })
					.then(res=>res.json().catch(()=>null))
					.then((j)=>{ if (j?.success) applyOverview(j); });
				const p2 = fetch(`/api/innox/charting/overview?symbol=${encodeURIComponent(toHKApiSymbol(selectedSymbol))}`, { cache: 'no-store' })
					.then(res=>res.json().catch(()=>null))
					.then((j)=>{ if (j?.success) applyOverview(j); });
				await Promise.race([p1, p2]).catch(()=>{});
			} catch {}
		})();
		return () => { aborted = true; };
	}, [selectedSymbol]);

	useEffect(() => {
		const q = symbolInput.trim();
		if (!q) { setSuggestions([]); setIsSuggestOpen(false); setHighlightIndex(-1); return; }
		let timer: any;
		const run = async () => {
			setIsSearching(true);
			try {
				// 1) 遠端優先
				const params = new URLSearchParams({ q });
				if (market !== 'auto') params.set('market', market.toUpperCase());
				const resp = await fetch(`/api/innox/upstream/search?${params.toString()}`);
				const data = await resp.json();
				let list: SuggestionItem[] = Array.isArray(data?.data)
					? data.data.map((it: any) => ({ symbol: String(it.symbol || ''), name: String(it.name || ''), exchange: String(it.exchange || ''), sector: String(it.sector || ''), industry: String(it.industry || '') }))
					: [];
				// 若遠端無名稱，嘗試用本地表補全名稱
				if (list.length) {
					try {
						const hkMod = await import('../_data/hkstocks.json');
						const usMod = await import('../_data/usstocks.json');
						const hk: any[] = (hkMod as any).default || hkMod || [];
						const us: any[] = (usMod as any).default || usMod || [];
						const hkMap = new Map(hk.map(it => [String(it.symbol || ''), String(it.name || '')]));
						const usMap = new Map(us.map(it => [String(it.symbol || ''), String(it.name || '')]));
						list = list.map(it => {
							if (it.name) return it;
							const s = String(it.symbol || '');
							const sHK = s.replace(/\.HK$/i,'').replace(/:HK$/i,'');
							const name = hkMap.get(sHK) || usMap.get(s) || '';
							return { ...it, name };
						});
					} catch {}
				setSuggestions(list);
				setIsSuggestOpen(list.length > 0);
				setHighlightIndex(list.length ? 0 : -1);
					return;
				}
				// 2) 遠端無結果時回退本地最近 + 內置清單
				let localList: SuggestionItem[] = [];
				try {
					const key = 'innox_recent_symbols';
					const raw = localStorage.getItem(key);
					const recent: any[] = raw ? JSON.parse(raw) : [];
					localList = recent.map(it => ({ symbol: String(it.symbol || '') }));
				} catch {}
				try {
					const hkMod = await import('../_data/hkstocks.json');
					const usMod = await import('../_data/usstocks.json');
					const hk: any[] = (hkMod as any).default || hkMod || [];
					const us: any[] = (usMod as any).default || usMod || [];
					const hkNorm = hk.map(it => ({ symbol: `${String(it.symbol || '')}:HK`, name: String(it.name || ''), exchange: 'HK' })); // 不補零
					const usNorm = us.map(it => ({ symbol: String(it.symbol || ''), name: String(it.name || ''), exchange: 'US' }));
					localList = [...localList, ...hkNorm, ...usNorm];
				} catch {}
				const normQ = q.toUpperCase();
				const localHits = localList.filter(it => it.symbol.toUpperCase().includes(normQ) || String(it.name||'').toUpperCase().includes(normQ));
				setSuggestions(localHits.slice(0, 10));
				setIsSuggestOpen(localHits.length > 0);
				setHighlightIndex(localHits.length ? 0 : -1);
			} catch {
				setSuggestions([]); setIsSuggestOpen(false); setHighlightIndex(-1);
			} finally { setIsSearching(false); }
		};
		timer = setTimeout(run, 150);
		return () => clearTimeout(timer);
	}, [symbolInput, market]);

	function handleApply(item: SuggestionItem) {
		setSelectedSymbol(item.symbol);
		setSymbolInput(item.symbol);
		if (item.name) setSelectedName(item.name);
		setIsSuggestOpen(false);
		setHighlightIndex(-1);
		pushRecentSymbol(item.symbol);
		const base = (pathname && pathname.startsWith('/innox/charting/')) ? pathname : '/innox/charting/overview';
		const nm = item.name || selectedName || '';
		const extra = nm ? `&name=${encodeURIComponent(nm)}` : '';
		router.push(`${base}?symbol=${encodeURIComponent(item.symbol)}${extra}`);
	}

	function handleSearch() {
		if (highlightIndex >= 0 && suggestions[highlightIndex]) return handleApply(suggestions[highlightIndex]);
		const norm = normalizeSymbol(symbolInput);
		if (!norm) return;
		setSelectedSymbol(norm);
		pushRecentSymbol(norm);
		const base = (pathname && pathname.startsWith('/innox/charting/')) ? pathname : '/innox/charting/overview';
		const nm = selectedName || '';
		const extra = nm ? `&name=${encodeURIComponent(nm)}` : '';
		router.push(`${base}?symbol=${encodeURIComponent(norm)}${extra}`);
	}

	const priceColor = liveChange == null ? textSecondary : (liveChange >= 0 ? 'green.400' : 'red.400');
	const arrow = liveChange == null ? '' : (liveChange >= 0 ? '▲' : '▼');

	function fmtTs(ts?: number | null) {
		if (!ts) return '';
		try { return new Date(ts * 1000).toLocaleString(); } catch { return ''; }
	}

	return (
		<>
			<Flex justify="space-between" align="center" mb={4}>
				<Box>
					<Heading fontSize={{ base: '2xl', md: '3xl' }} fontWeight="800" mb={1}>{selectedName || '—'} ({selectedSymbol})</Heading>
					<Text color={priceColor}>
						{t('innox/charting:overview.priceInfo')}：{livePrice != null ? `${currency || '$'}${livePrice.toFixed(2)}` : '--'}
						{liveChange != null && liveChangePct != null ? ` ${arrow}(${liveChange.toFixed(2)}, ${(liveChangePct).toFixed(2)}%)` : ''}
					</Text>
					{(postPrice != null || ovnPrice != null) && (
						<Text fontSize="xs" color={textSecondary} mt={1}>
							{postPrice != null ? `${t('innox/charting:overview.postMarket')}${currency}${postPrice.toFixed(2)} ${postChg!=null && postChgPct!=null ? `${postChg>=0?'+':''}${currency}${postChg.toFixed(2)} (${postChgPct.toFixed(2)}%)` : ''} ${fmtTs(postTime)}` : ''}
							{postPrice != null && ovnPrice != null ? ' · ' : ''}
							{ovnPrice != null ? `${t('innox/charting:overview.overnight')}${currency}${ovnPrice.toFixed(2)} ${ovnChg!=null && ovnChgPct!=null ? `${ovnChg>=0?'+':''}${currency}${ovnChg.toFixed(2)} (${ovnChgPct.toFixed(2)}%)` : ''} ${fmtTs(ovnTime)}` : ''}
						</Text>
					)}

				</Box>
				<HStack spacing={2} align="center">
					{/* 移除市场选择器，仅保留搜索 */}
					<Box position="relative" maxW={{ base: '260px', md: '420px' }} w="full">
						<InputGroup size="lg">
							<InputLeftElement pointerEvents="none">
								<Icon as={MdSearch} color={textSecondary} />
							</InputLeftElement>
							<Input
								borderRadius="14px"
								focusBorderColor="brand.500"
								_placeholder={{ color: textSecondary }}
								_placeholderShown={{}}
								_hover={{ borderColor: 'brand.500' }}
								_focus={{ boxShadow: '0 0 0 1px var(--chakra-colors-brand-500)', borderColor: 'brand.500' }}
								placeholder={t('innox/charting:industry.searchInputPlaceholder')}
								value={symbolInput}
								onChange={(e) => setSymbolInput(e.target.value)}
								onFocus={() => suggestions.length && setIsSuggestOpen(true)}
								onKeyDown={(e) => {
								if (e.key === 'ArrowDown') { e.preventDefault(); setHighlightIndex((i) => Math.min(i + 1, suggestions.length - 1)); }
								else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlightIndex((i) => Math.max(i - 1, 0)); }
								else if (e.key === 'Enter') { handleSearch(); }
							}}
							/>
						</InputGroup>
						{isSuggestOpen && (
							<Box position="absolute" zIndex={1500} top="50px" w="full" bg={dropdownBg} borderWidth="1px" borderColor={dropdownBorder} borderRadius="14px" boxShadow="lg" maxH="360px" overflowY="auto" onMouseLeave={() => setIsSuggestOpen(false)}>
								{suggestions.map((it, idx) => (
									<Button key={`${it.symbol}-${idx}`} justifyContent="flex-start" variant={idx === highlightIndex ? 'solid' : 'ghost'} onMouseEnter={() => setHighlightIndex(idx)} onMouseDown={(e) => e.preventDefault()} onClick={() => handleApply(it)} w="full" py={3} borderRadius="0">
										<Box textAlign="left">
											<Text fontWeight="600">{it.symbol} {it.name ? `- ${it.name}` : ''}</Text>
											<Text fontSize="xs" color={textSecondary}>{[it.exchange, it.sector, it.industry].filter(Boolean).join(' • ')}</Text>
										</Box>
									</Button>
								))}
							</Box>
						)}
					</Box>
					<Button size="lg" borderRadius="14px" px={6} onClick={handleSearch}>{t('innox/charting:industry.searchButton')}</Button>
				</HStack>
			</Flex>
		</>
	);
} 