'use client'

import React from 'react';
import {
	Box,
	VStack,
	HStack,
	Grid,
	GridItem,
	Textarea,
	Text,
	Button,
	Badge,
	Icon,
	Wrap,
	WrapItem,
	Tag,
	Progress,
	Accordion,
	AccordionItem,
	AccordionButton,
	AccordionPanel,
	AccordionIcon,
	IconButton,
	Menu as CMenu,
	MenuButton,
	MenuList,
	MenuItem,
	Portal,
	useColorModeValue,
	Heading,
	Spinner,
} from '@chakra-ui/react';
import { MdPlayArrow } from 'react-icons/md';
import { FiMoreVertical } from 'react-icons/fi';
import ToolCanvas from './components/ToolCanvas';
// FlowBoard 视图已简化为计数徽章 + 进度条
import AnswerPanel from './components/AnswerPanel';
import Card from 'components/card/Card';
import { useTranslation } from 'react-i18next';

export default function AnalysisPage() {
	const { t, i18n } = useTranslation();
	const brandColor = useColorModeValue('brand.500', 'brand.400');
	const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.200');

	const defaultPrompt = '請分析 騰訊控股(0700.HK) 未來一年投資價值，包含估值、風險、主要驅動與來源。';
	const [prompt, setPrompt] = React.useState<string>('');
	const [isFocused, setIsFocused] = React.useState<boolean>(false);
	const autofillOnceRef = React.useRef<boolean>(true); // 關閉自動回填
	const [interval] = React.useState<string>('1d');
	const [range] = React.useState<string>('1y');
	const [maxTurns] = React.useState<number>(3);
	const [maxSteps] = React.useState<number>(40);
	const [noSupervisor] = React.useState<boolean>(false);

	const [loading, setLoading] = React.useState<boolean>(false); // 保留佔位，後續可接入整體 loading 狀態
	const [startKey, setStartKey] = React.useState<number>(0);
	const [events, setEvents] = React.useState<{ type: string; data?: any; timestamp?: number }[]>([]);
	const [docHtml, setDocHtml] = React.useState<string | null>(null);
	const [pdfUrl, setPdfUrl] = React.useState<string | null>(null);
	// 當前任務
	const [jobId, setJobId] = React.useState<string | null>(null);
	const [job, setJob] = React.useState<any>(null);

	// 生成歷史報告顯示標題
	const pickReportTitle = React.useCallback((it: any) => {
		const server = String(it?.displayTitle || '').trim();
		if (server) return server;
		const plain = String(it?.title || '').trim();
		if (plain && plain !== '分析' && plain !== '分析報告' && !/e?html/i.test(plain)) return plain;
		const sym = String(it?.symbol || '').trim();
		if (sym) return `${sym} 分析報告`;
		const id = String(it?.reportId || '').trim();
		if (id) return `分析報告 ${id.slice(-6)}`;
		return '分析報告';
	}, []);

	// 針對缺省標題，從 HTML 內容抓取首個 H1 作為名稱（僅客戶端）
	const [titleCache, setTitleCache] = React.useState<Record<string, string>>({});
	const isGenericTitle = React.useCallback((s?: string) => {
		const x = String(s || '').trim();
		if (!x) return true;
		const lx = x.toLowerCase();
		return x === '分析' || x === '分析報告' || lx.includes('html') || lx === 'report' || lx === 'analysis';
	}, []);
	const fetchTitleFromHtml = React.useCallback(async (url: string): Promise<string | null> => {
		try {
			const r = await fetch(url, { credentials: 'include' as any } as any);
			const html = await r.text();
			const doc = new DOMParser().parseFromString(html, 'text/html');
			const el = doc.querySelector('h1, .report-title, header h1, header .title, .doc-title');
			const text = String(el?.textContent || '').trim();
			return text || null;
		} catch { return null; }
	}, []);
	/* defer title extraction until history is loaded */

	// 初次加载：尝试读取该用户最新报告
	React.useEffect(() => {
		(async () => {
			try {
				const r = await fetch('/api/innox/analysis/report/latest', { credentials: 'include' as any } as any);
				const j = await r.json().catch(()=>null);
				if (j?.success && j?.data?.url) setDocHtml(String(j.data.url));
			} catch {}
		})();
	}, []);

	// 輪詢當前 job 狀態
	React.useEffect(() => {
		if (!jobId) return;
		let alive = true;
		const tick = async () => {
			try {
				const r = await fetch(`/api/innox/analysis/report/job?jobId=${encodeURIComponent(jobId)}`, { credentials: 'include' as any } as any);
				const j = await r.json().catch(()=>null);
				if (alive && j?.success) setJob(j.data);
			} catch {}
		};
		tick();
		const id = setInterval(tick, 3000);
		return () => { alive = false; clearInterval(id); };
	}, [jobId]);

	const run = React.useCallback(async () => {
		if (!prompt) return;
			setLoading(true);
		setDocHtml(null);
		setPdfUrl(null);
		setEvents([]);
		// 後台啟動任務
		try {
			const r = await fetch('/api/innox/analysis/report/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: '', prompt, interval, range, noSupervisor, maxSupervisorTurns: maxTurns, maxSteps }), credentials: 'include' as any } as any);
			const j = await r.json().catch(()=>null);
			if (j?.success && j?.jobId) setJobId(String(j.jobId));
		} catch {}
		// 同時開啟 SSE 預覽（可離開頁面，job仍持續）
		setStartKey(Date.now());
	}, [prompt, interval, range, noSupervisor, maxTurns, maxSteps]);

	// 历史报告
	const [history, setHistory] = React.useState<{ items: Array<any>; total: number; page: number; size: number }>({ items: [], total: 0, page: 1, size: 10 });
	const [loadingHistory, setLoadingHistory] = React.useState<boolean>(false);
	const loadHistory = React.useCallback(async (page = 1) => {
		try {
			setLoadingHistory(true);
			const r = await fetch(`/api/innox/analysis/report/history?page=${page}&size=${history.size}`, { credentials: 'include' as any } as any);
			const j = await r.json().catch(()=>null);
			if (j?.success) setHistory(j.data);
		} catch {} finally { setLoadingHistory(false); }
	}, [history.size]);
	React.useEffect(()=>{ loadHistory(1); }, [loadHistory]);

	// 歷史列表加載後，補抓 HTML 標題
	React.useEffect(() => {
		(async () => {
			const tasks = (history?.items || []).map(async (it: any) => {
				if (!it?._id) return;
				if (titleCache[it._id]) return;
				const baseTitle = String(it?.displayTitle || it?.title || '').trim();
				if (!isGenericTitle(baseTitle)) return;
				const url = String(it?.publicUrl || '');
				if (!url) return;
				const name = await fetchTitleFromHtml(url);
				if (name && name.length > 0) setTitleCache(prev => ({ ...prev, [it._id]: name }));
			});
			await Promise.allSettled(tasks);
		})();
	}, [history.items, isGenericTitle, fetchTitleFromHtml, titleCache]);

	// 推薦示例（更易點選的標籤）
	const suggestionItems = React.useMemo(() => {
		const fromI18n = (t('innox/analysis:suggestions', { returnObjects: true }) as any) || [];
		let out = Array.isArray(fromI18n) && fromI18n.length > 0 ? fromI18n : [];
		// 若語言為 zh-* 但建議內容看起來是英文，則提供繁體默認建議作為回退
		const isZh = String(i18n?.language || '').toLowerCase().startsWith('zh');
		const looksEnglish = out.length > 0 && /[A-Za-z]/.test(String(out[0]?.value || '')) && !/[\u4e00-\u9fa5\u3400-\u9FFF]/.test(String(out[0]?.value || ''));
		if (isZh && looksEnglish) {
			out = [
				{ label: '默認示例', value: '請分析 騰訊控股(0700.HK) 未來一年投資價值，包含估值、風險、主要驅動與來源。' },
				{ label: '0700.HK', value: '請分析 騰訊控股(0700.HK) 未來一年投資價值，包含估值、風險、主要驅動與來源。' },
				{ label: 'SPY vs QQQ', value: '請比較 標普500 ETF(SPY) 與 納斯達克100 ETF(QQQ) 過去三年回報、回撤與夏普比率，並給出建議與依據。' },
				{ label: '1211.HK', value: '請評估 比亞迪(1211.HK) 當前估值是否合理，列出關鍵假設、敏感性與風險來源。' },
				{ label: '1810.HK', value: '請總結 小米(1810.HK) 最新季度業績重點、分部表現與風險提示，附來源連結。' }
			];
		}
		return out;
	}, [t, i18n?.language]);

	// 關閉自動回填：僅在點擊示例時填入
	React.useEffect(() => { /* no auto fill */ }, [i18n?.language, suggestionItems]);

  return (
		<Box p={{ base: 2, md: 4 }}>
			{/* 新布局：左側（輸入/流程/歷史） + 右側（報告預覽） */}
			<Grid templateColumns={{ base: '1fr', xl: '420px minmax(720px,1fr)' }} gap={4} alignItems="start" alignContent="start">
				{/* 左側欄 */}
				<GridItem position={{ base: 'static', xl: 'sticky' }} top={{ base: 0, xl: 6 }} alignSelf="start" maxH={{ base: 'auto', xl: 'calc(100vh - 90px)' }} overflowY={{ base: 'visible', xl: 'auto' }}>
					<VStack align="stretch" spacing={4}>
						{/* 輸入與操作區 */}
						<Card p={3}>
							<HStack mb={2} spacing={3} align="center">
								<Box w="6px" h="16px" bg={brandColor} borderRadius="full" />
								<Heading size="sm">{t('innox/analysis:input.title', { defaultValue: '智能報告' }) as string}</Heading>
							</HStack>
							<VStack align="stretch" spacing={3}>
								<Textarea
									placeholder={t('innox/analysis:input.placeholder', { defaultValue: '輸入你的金融問題（按 Ctrl+Enter 開始分析）' }) as string}
									value={prompt}
									onChange={(e)=>setPrompt(e.target.value)}
									onFocus={(e)=>{ setIsFocused(true); try { e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch {} }}
									onBlur={()=> setIsFocused(false)}
									onKeyDown={(e)=>{ if (e.ctrlKey && e.key === 'Enter') run(); }}
									rows={3}
									focusBorderColor='brand.500'
									_hover={{ borderColor: 'brand.400' }}
								/>
								<Button w="full" size="sm" colorScheme="brand" leftIcon={<Icon as={MdPlayArrow} />} onClick={run}>
									{t('innox/analysis:actions.run', { defaultValue: '多智能體分析' })}
								</Button>
								{(!isFocused && !prompt) && (
									<>
										<Text fontSize="xs" color="gray.500">{t('innox/analysis:recommended.label', { defaultValue: '推薦示例：' })}</Text>
										<Wrap spacing="6px">
											{suggestionItems.map((s, i) => (
												<WrapItem key={`${i}_${s.label}`}>
													<Tag size="sm" variant="subtle" colorScheme="purple" cursor="pointer" onClick={()=>setPrompt(s.value)}>{s.label}</Tag>
												</WrapItem>
											))}
										</Wrap>
									</>
								)}
							</VStack>
						</Card>

						{/* 控制台（直接展示 + 進度條） */}
						<Card p={3}>
							<VStack align="stretch" spacing={2}>
								<HStack w="full" justify="space-between">
									<HStack spacing={3}>
										<Box w="6px" h="16px" bg={brandColor} borderRadius="full" />
										<Text fontWeight="bold">{t('innox/analysis:console.title', { defaultValue: '多智能體控制台' })}</Text>
									</HStack>
									<Badge colorScheme="brand" variant="subtle">{Math.round(Number(job?.progress || 0))}%</Badge>
								</HStack>
								<ToolCanvas
									prompt={prompt}
									range={range}
									interval={interval}
									maxSupervisorTurns={maxTurns}
									maxSteps={maxSteps}
									noSupervisor={noSupervisor}
									startKey={startKey}
									onEventAction={(e)=> setEvents((prev)=>[...prev, { ...e, timestamp: Date.now() }])}
									onCompleteAction={(d)=>{ setDocHtml((d as any)?.docHtml || null); setPdfUrl(null); setLoading(false); loadHistory(1); }}
									showToolbar={false}
									// ToolCanvas uses minimal=1 parameter to prevent duplicate report generation.
									// The actual report is created by the /api/innox/analysis/report/start endpoint.
								/>
								<Progress value={isFinite(Number(job?.progress)) ? Number(job?.progress) : 0} size="sm" colorScheme="brand" />
							</VStack>
						</Card>

						{/* 流程 + 進度 */}
						<Card p={3}>
							<HStack justify="space-between" mb={2}>
								<HStack spacing={3}>
									<Box w="6px" h="16px" bg={brandColor} borderRadius="full" />
									<Text fontWeight="bold">{t('innox/analysis:flow.title', { defaultValue: '流程' })}</Text>
								</HStack>
								<Badge borderRadius="full" px={2}>{(events?.length || 0).toString()}</Badge>
							</HStack>
							{(() => {
								const pct = Math.round(Number(job?.progress || 0));
								const status = String(job?.status || '').toLowerCase();
								const map: Record<string, any> = { failed: 'red', running: 'blue', queued: 'gray', completed: 'green', success: 'green' };
								const color = map[status] || 'gray';
								const label = status ? status.toUpperCase() : 'IDLE';
								return (
									<VStack align="stretch" spacing={2}>
										<HStack justify="space-between">
											<HStack spacing={2}>
												<Badge colorScheme={color} variant="subtle" px={2}>{label}</Badge>
												<Text fontSize="sm" color="gray.600">{isFinite(pct) ? `${pct}%` : '--'}</Text>
											</HStack>
											<Text fontSize="xs" color="gray.500">實時更新</Text>
										</HStack>
										<Progress value={isFinite(pct) ? pct : 0} size="sm" colorScheme="brand" />
									</VStack>
								);
							})()}
						</Card>

						{/* 歷史報告（可滾動） */}
						<Card p={3}>
							<HStack justify="space-between" mb={2}>
								<HStack spacing={3}>
									<Box w="6px" h="16px" bg={brandColor} borderRadius="full" />
									<Text fontWeight="bold">{t('innox/analysis:history.title', { defaultValue: '歷史報告' })}</Text>
								</HStack>
							</HStack>
							<VStack align="stretch" spacing={0} maxH={{ base: '420px', xl: 'calc(100vh - 480px)' }} overflowY="auto" borderTopWidth="1px" borderColor={borderColor}>
								{history.items.map((it:any, idx:number) => (
									<Box key={it._id} px={3} py={3} borderBottomWidth={idx===history.items.length-1? '0':'1px'} borderColor={borderColor}>
										<HStack w="full" justify="space-between">
											{(() => {
												const raw = titleCache[it._id] || pickReportTitle(it);
												const safe = (/html/i.test(raw) ? '分析報告' : raw);
												return <Text noOfLines={1} flex={1} pr={3}>{safe}</Text>;
											})()}
											<HStack spacing={2} flexShrink={0}>
												<Text fontSize="sm" color="gray.500">{new Date(it.createdAt).toLocaleString()}</Text>
												{(
													<CMenu placement="bottom-end" children={(
														<>
															<MenuButton as={IconButton} aria-label="more" size="sm" variant="ghost" icon={<FiMoreVertical />} />
															<Portal children={(
																<MenuList minW="140px">
																	<MenuItem _hover={{ color: 'purple.400' }} onClick={()=> window.open(String(it.publicUrl || ''), '_blank', 'noopener')}>新標籤</MenuItem>
																	<MenuItem _hover={{ color: 'purple.400' }} onClick={()=> setDocHtml(String(it.publicUrl || ''))}>{t('common:buttons.preview', { defaultValue: '預覽' })}</MenuItem>
																</MenuList>
															)} />
														</>
													)} />
												)}
											</HStack>
										</HStack>
									</Box>
								))}
								{history.items.length === 0 && (
									<Box px={2} py={3}><Text fontSize="sm" color="gray.500">{t('innox/analysis:history.none', { defaultValue: '暫無歷史報告' })}</Text></Box>
								)}
							</VStack>
							<HStack justify="space-between" mt={2}>
								<Text fontSize="xs" color="gray.500">{t('innox/analysis:history.page', { defaultValue: '第 {{page}} 頁', page: history.page })}</Text>
								<HStack>
									<Button size="xs" onClick={()=>loadHistory(Math.max(1, history.page-1))} isDisabled={loadingHistory || history.page<=1}>{t('innox/analysis:history.prev', { defaultValue: '上一頁' })}</Button>
									<Button size="xs" onClick={()=>loadHistory(history.page+1)} isDisabled={loadingHistory || history.page*history.size>=history.total}>{t('innox/analysis:history.next', { defaultValue: '下一頁' })}</Button>
								</HStack>
							</HStack>
						</Card>
					</VStack>
				</GridItem>

				{/* 右側主區域：報告預覽 */}
				<GridItem>
					{(() => {
						const status = String(job?.status || '').toLowerCase();
						const isGenerating = loading || status === 'running' || status === 'queued';
						if (isGenerating) {
							return (
								<Card p={6} h={{ base: '60vh', xl: 'calc(100vh - 120px)' }} display="flex" alignItems="center" justifyContent="center">
									<VStack spacing={4} align="center">
										<Spinner thickness='4px' speed='0.7s' emptyColor='gray.200' color='brand.500' size='xl' />
										<Heading size="sm">正在生成專業研究報告</Heading>
										<Text fontSize="sm" color="gray.600">生成約需 5–10 分鐘。你可暫時離開本頁，稍後回來查看，任務會在後台持續執行。</Text>
										<Text fontSize="xs" color="gray.500">進度會自動更新，亦可在左側「歷史報告」中查看最新結果。</Text>
										{/* 步驟日誌 */}
										<Box w="full" pt={4} mt={2} borderTopWidth="1px" borderColor="gray.200">
											<VStack align="stretch" spacing={2} maxH="260px" overflowY="auto">
												{(events || []).slice(-50).map((e, i) => {
													const ty = String((e as any)?.type || '').toLowerCase();
													const d: any = (e as any)?.data || {};
													const pretty: any = d?.data ?? d;
													
													// 使用後端提供的描述，如果有的話
													let line = pretty?.description || '';
													
													// 如果後端沒有提供描述，則使用前端格式化邏輯（兼容舊版後端）
													if (!line) {
														if (ty === 'start') {
															line = `開始分析任務`;
														} else if (ty === 'supervisor:decision') {
															line = `決策：下一步 → ${pretty?.next || pretty?.data?.next || '繼續'}`;
														} else if (ty === 'tool:start') {
															const toolName = pretty?.name || '-';
															const q = pretty?.input?.q || pretty?.input?.query || '';
															if (toolName === 'tavily_search') {
																line = `搜索：${q ? String(q).slice(0,80) : '相關資訊'}`;
															} else if (toolName === 'tavily_extract') {
																line = `提取：${q ? String(q).slice(0,80) : '網頁內容'}`;
															} else if (toolName === 'tavily_crawler') {
																line = `爬取：${q ? String(q).slice(0,80) : '網站內容'}`;
															} else if (toolName === 'fundamentals_v11') {
																line = `獲取財務數據：${pretty?.input?.symbols || ''}`;
															} else {
																line = `工具啟動：${toolName}`;
															}
														} else if (ty === 'tool:end') {
															const toolName = pretty?.name || '-';
															if (toolName === 'tavily_search') {
																const resultCount = Array.isArray(pretty?.output?.results) ? pretty.output.results.length : 0;
																line = `搜索完成：找到 ${resultCount} 條結果`;
															} else if (toolName === 'tavily_extract') {
																line = `提取完成：網頁內容已解析`;
															} else if (toolName === 'tavily_crawler') {
																line = `爬取完成：網站內容已獲取`;
															} else if (toolName === 'fundamentals_v11') {
																line = `財務數據獲取完成`;
															} else {
																line = `工具完成：${toolName}`;
															}
														} else if (ty === 'planner:start') {
															line = `規劃器：開始制定分析計劃`;
														} else if (ty === 'planner:done') {
															line = `規劃器：分析計劃已完成`;
														} else if (ty === 'research:start') {
															line = `研究：開始收集資料`;
														} else if (ty === 'research:done') {
															line = `研究：資料收集完成`;
														} else if (ty === 'crawler:start') {
															line = `爬蟲：開始爬取網頁`;
														} else if (ty === 'crawler:done') {
															line = `爬蟲：網頁爬取完成`;
														} else if (ty === 'data:start') {
															line = `數據：開始處理數據`;
														} else if (ty === 'data:done') {
															line = `數據：數據處理完成`;
														} else if (ty === 'quant:start') {
															line = `量化：開始數據分析`;
														} else if (ty === 'quant:done') {
															line = `量化：數據分析完成`;
														} else if (ty === 'analytics:start') {
															line = `分析：開始深度分析`;
														} else if (ty === 'analytics:done') {
															line = `分析：深度分析完成`;
														} else if (ty === 'risk:start') {
															line = `風險：開始評估風險`;
														} else if (ty === 'risk:done') {
															line = `風險：風險評估完成`;
														} else if (ty === 'writer:start') {
															line = `撰寫：開始撰寫報告`;
														} else if (ty === 'writer:done') {
															line = `撰寫：報告撰寫完成`;
														} else if (ty === 'review:start') {
															line = `審核：開始審核報告`;
														} else if (ty === 'review:done') {
															line = `審核：報告審核完成`;
														} else if (ty === 'publishing:done') {
															line = `發布：報告發布完成`;
														} else if (ty === 'complete') {
															line = `✅ 任務完成`;
														} else if (/error$/.test(ty)) {
															line = `❌ 錯誤：${String(pretty?.message || '').slice(0,120)}`;
														} else if (ty === 'token:usage') {
															// 跳過 token 使用情況，不顯示
															return null;
														} else if (ty === 'log') {
															const msg = String(pretty?.message || '');
															if (msg.includes('token') || msg.includes('tavily')) {
																// 跳過統計信息
																return null;
															}
															line = `${msg}`;
														} else {
															// 其他未知類型，顯示原始類型
															line = ty;
														}
													}
													
													// 添加上下文信息（如果有）
													if (pretty?.contentLength && !line.includes('條結果') && !line.includes('已解析')) {
														line += ` (${pretty.contentLength} 字)`;
													}
													if (pretty?.urlCount && pretty?.fetchedCount) {
														line += ` (${pretty.fetchedCount}/${pretty.urlCount} 個URL)`;
													}
													if (pretty?.metricsCount && !isNaN(pretty.metricsCount)) {
														line += ` (${pretty.metricsCount} 個指標)`;
													}
													
													return (
														<HStack key={`${(e as any)?.timestamp || i}_${i}`} spacing={2} align="start">
															<Box w="6px" h="6px" borderRadius="full" bg="brand.500" mt="6px" />
															<Text fontSize="xs" color="gray.700">{line}</Text>
														</HStack>
													);
												})}
											{(events || []).length === 0 && (
												<Text fontSize="xs" color="gray.500">正在初始化任務…</Text>
											)}
										</VStack>
										</Box>
									</VStack>
								</Card>
							);
						}
						return <AnswerPanel docHtml={docHtml || ''} pdfUrl={pdfUrl || undefined} embedded />;
					})()}
				</GridItem>
			</Grid>
		</Box>
	);
} 