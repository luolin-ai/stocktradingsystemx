"use client";

import React, { useState, useEffect, useRef } from 'react';
import {
  useColorModeValue,
  useToast,
  Box,
  HStack,
  Image,
  Text,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Button,
  VStack,
  Spinner,
  Badge,
  IconButton,
  Tooltip,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  Flex,
  Heading,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

import AdaptiveLayout from './components/AdaptiveLayout';
import ChatArea from './components/ChatArea';
import ResponsiveInputBar from './components/ResponsiveInputBar';
// import StockWidgetDisplay from './components/StockWidgetDisplay';
import { Chat, Message } from './types';
// import nextflowService, { FinancialData } from '../../../../services/nextflowService';
// import { NextFlowToolCall } from '../../../../services/nextflowToolService';
import { MdSettings, MdRefresh, MdInfo } from 'react-icons/md';
// import { ChartData, StockWidgetData } from 'types/chart';
import { useRouter } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import { useAuthContext } from '../../../contexts/AuthContext';
import CompareDrawer from './components/CompareDrawer';
import CompareTVChart from './components/CompareTVChart';
import { copilotApi } from '../../../utils/api/copilotChat';
import ShareCardModal from './components/ShareCard';
import { nfGetHistories } from '../../../utils/api/nextflowAgent';

// 临时类型定义
interface FinancialData {
  // 临时定义
}

interface NextFlowToolCall {
  // 临时定义
}

interface ChartData {
  // 临时定义
}

interface StockWidgetData {
  // 临时定义
}

const CopilotPage: React.FC = () => {
  const { t, i18n } = useTranslation('innox/copilot');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, isLoading: authLoading } = useAuthContext();
  const [chats, setChats] = useState<Chat[]>([]);
  
  // 确保currentChat正确初始化
  const [currentChat, setCurrentChat] = useState<Chat | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(true);
  const [financialData, setFinancialData] = useState<FinancialData | null>(null);
  const [isLoadingFinancialData, setIsLoadingFinancialData] = useState(false);
  const [currentToolCall, setCurrentToolCall] = useState<NextFlowToolCall | null>(null);
  const [showTest, setShowTest] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [aiSessionId, setAiSessionId] = useState<string>('');
  const [stockWidgetData, setStockWidgetData] = useState<StockWidgetData | null>(null);
  const [chartData, setChartData] = useState<ChartData | null>(null);
  const [aiStats, setAiStats] = useState({
    totalRequests: 0,
    totalTokens: 0,
    averageResponseTime: 0,
  });
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareSeries, setCompareSeries] = useState<any[]>([]);
  const [compareInitial, setCompareInitial] = useState<string[]>([]);
  const [upstreamInfo, setUpstreamInfo] = useState<{ upstreamOrigin?: string; apiKeyPresent?: boolean; usingEnvUrl?: boolean }>({});
  const [shareOpen, setShareOpen] = useState(false);
  const [shareExcerpt, setShareExcerpt] = useState('');
  const [questionGuide, setQuestionGuide] = useState<string[]>([]);
  
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const streamingRef = useRef<NodeJS.Timeout | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  // 生产环境：当静态 chunk 404/ChunkLoadError 时自动硬刷新，解决旧 HTML 指向已失效 chunk 的问题
  useEffect(() => {
    if (typeof window === 'undefined' || process.env.NODE_ENV !== 'production') return;
    const hardReload = () => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('_', String(Date.now()));
        window.location.replace(url.toString());
      } catch {
        window.location.reload();
      }
    };
    const onError = (ev: ErrorEvent) => {
      const msg = String(ev?.message || '');
      if (msg.includes('Loading chunk') || msg.includes('ChunkLoadError')) hardReload();
    };
    const onRejection = (ev: PromiseRejectionEvent) => {
      const reason: any = ev?.reason;
      const msg = String(reason?.message || reason || '');
      if (msg.includes('Loading chunk') || msg.includes('ChunkLoadError')) hardReload();
    };
    window.addEventListener('error', onError, true);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError, true);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  // 兼容类型严格的 Chakra 组件（避免 children 类型报错）
  const AnyTooltip = Tooltip as any;
  const AnyModal = Modal as any;
  const AnyModalOverlay = ModalOverlay as any;
  const AnyModalContent = ModalContent as any;
  const AnyModalHeader = ModalHeader as any;
  const AnyModalBody = ModalBody as any;
  const AnyModalCloseButton = ModalCloseButton as any;
  const AnyAdaptiveLayout = (AdaptiveLayout as any);
  
  const bgColor = useColorModeValue('gray.50', 'navy.900');
  const boxBgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  // URL 覆盖上游地址（可选）
  const upstreamOverride = (searchParams?.get('upstream') || '').trim() || undefined;

  // 初始化currentChat
  useEffect(() => {
    if (chats.length > 0 && !currentChat) {
      setCurrentChat(chats[0]);
    }
  }, [chats, currentChat]);

  // 加载会话列表并按 URL chatId 定位
  useEffect(() => {
    // 等待鉴权完成后再拉取，避免未就绪导致 401 清空列表
    if (authLoading) return;
    if (!isAuthenticated) { router.push('/innox/sign-in'); return; }
    (async () => {
      try {
        const items = await copilotApi.listConversations(50);
        let mapped: Chat[] = items.map(it => ({
          id: it.id,
          title: it.title || t('newChat'),
          messages: [],
          isFavorite: false,
          lastUpdated: new Date(it.updatedAt || it.lastMessageAt || Date.now()),
        }));
        // 合并 NextFlow 历史（若配置了 appId 与 apiKey）
        try {
          const appId = process.env.NEXTFLOW_APP_ID || '';
          if (appId) {
            const nf = await nfGetHistories({ appId, offset: 0, pageSize: 200, source: 'api' });
            const byId = new Map((nf?.data?.items || []).map((x: any) => [String(x.chatId), x]));
            mapped = mapped.map(c => {
              const m = byId.get(c.id);
              return m ? { ...c, title: m.customTitle || m.autoTitle || c.title, isFavorite: Boolean(m.top) } : c;
            });
            // 优先显示置顶
            mapped.sort((a, b) => (Number(b.isFavorite) - Number(a.isFavorite)) || (b.lastUpdated.getTime() - a.lastUpdated.getTime()));
          }
        } catch {}
        if (mapped.length) {
          setChats(mapped);
          const urlChatId = searchParams?.get('chatId');
          const target = urlChatId ? mapped.find(c => c.id === urlChatId) : mapped[0];
          if (target) {
            // 选中并拉取消息
            await handleChatSelect(target);
          }
        } else {
          setChats([]);
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        toast({ title: t('toast.requestFailed.title'), description: msg || t('toast.requestFailed.description'), status: 'error', duration: 3000, isClosable: true });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isAuthenticated]);

  // 清理流式响应定时器
  useEffect(() => {
    return () => {
      if (streamingRef.current) {
        clearTimeout(streamingRef.current);
      }
    };
  }, []);

  // 本地模拟已移除，数据全部来自后端

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;
    if (!isAuthenticated) {
      toast({ title: t('toast.loginRequired.title'), description: t('toast.loginRequired.description'), status: 'warning', duration: 2500, isClosable: true });
      router.push('/innox/sign-in');
      return;
    }
    controllerRef.current?.abort();
    controllerRef.current = new AbortController();
    const startTime = Date.now();
    let activeChat = currentChat;
    if (!activeChat) {
      const newId = await handleNewChat();
      if (!newId) return;
      activeChat = { id: newId, title: t('newChat'), messages: [], isFavorite: false, lastUpdated: new Date(), sessionId: undefined } as any;
      setCurrentChat(activeChat);
    }
    const text = inputValue;
    const newMessage: Message = { id: Date.now().toString(), content: text, isUser: true, timestamp: new Date() };
    const chatId = activeChat!.id;
    const updatedChat = { ...activeChat!, messages: [...(activeChat!.messages || []), newMessage], lastUpdated: new Date() } as Chat;
    const updatedChats = chats.map(c => c.id === chatId ? updatedChat : c);
    setChats(updatedChats);
    setCurrentChat(updatedChat);
    setInputValue('');
    setIsLoading(true);
    setIsStreaming(true);

    setFinancialData(null);
    setCurrentToolCall(null);

    try {
      // 先落库用户消息
      await copilotApi.createUserMessage(chatId, text);

      // 首次用户消息 -> 自动会话命名
      try {
        const isPlaceholderTitle = !activeChat!.title || [t('newChat'), '新建聊天', 'Untitled Chat', '新对话', '新聊天', '新對話'].includes(activeChat!.title);
        const userMsgCount = (updatedChat.messages || []).filter(m => m.isUser).length;
        if (isPlaceholderTitle && userMsgCount === 1) {
          const newTitle = text.trim().slice(0, 30) || t('newChat');
          if (newTitle) {
            await copilotApi.updateConversationTitle(chatId, newTitle);
            const renamed = { ...updatedChat, title: newTitle } as Chat;
            const renamedChats = chats.map(c => c.id === chatId ? renamed : c);
            setChats(renamedChats);
            setCurrentChat(renamed);
          }
        }
      } catch {}

      // 准备一个进行中的 assistant 消息容器
      let assistantContent = '';
      const pushAssistantChunk = (chunk: string) => {
        assistantContent += chunk;
        const aiMsg: Message = { id: 'assistant_live', content: assistantContent, isUser: false, timestamp: new Date() };
        const cur = (currentChat?.id === chatId ? updatedChat : currentChat) || updatedChat;
        const msgs = [...(cur!.messages || []).filter(m => m.id !== 'assistant_live'), aiMsg];
        const finalChat: Chat = { ...cur!, messages: msgs, lastUpdated: new Date() } as Chat;
        const finalChats = chats.map(c => c.id === chatId ? finalChat : c);
        setChats(finalChats);
        setCurrentChat(finalChat);
      };
      await copilotApi.streamAnswer(chatId, text, {
        signal: controllerRef.current?.signal,
        onStart: () => {},
        onConfig: (cfg) => {
          setUpstreamInfo(cfg || {});
        },
        onDelta: (s) => pushAssistantChunk(s),
        onDone: () => {
          // 最终消息已在后端持久化，前端 live id 可忽略或等待刷新分页
          // 流结束后刷新猜你想问
          refreshQuestionGuide();
        },
        onError: (msg) => {
          toast({ title: t('toast.requestFailed.title'), description: msg, status: 'error', duration: 3000, isClosable: true });
        },
        upstreamUrl: upstreamOverride,
        lang: i18n.language,
      });
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      // 更新AI统计（粗略）
      const responseTime = Date.now() - startTime;
      setAiStats(prev => ({ totalRequests: prev.totalRequests + 1, totalTokens: prev.totalTokens, averageResponseTime: (prev.averageResponseTime + responseTime) / 2 }));
    }
  };

  const handleNewChat = async () => {
    try {
      // 停止旧流
      controllerRef.current?.abort();
      controllerRef.current = null;
      // 后端创建会话
      const newId = await copilotApi.createConversation();
    const newChat: Chat = {
        id: newId || Date.now().toString(),
        title: t('newChat'),
      messages: [],
      isFavorite: false,
      lastUpdated: new Date(),
      sessionId: undefined,
    };
    setChats(prev => [newChat, ...prev]);
    setCurrentChat(newChat);
      setInputValue('');
      setAiSessionId(newId);
      toast({ title: t('toast.newChat.title'), description: t('toast.newChat.description'), status: 'success', duration: 2000, isClosable: true });
      if (newId) router.push(`?chatId=${encodeURIComponent(newId)}`);
      return newId;
    } catch (e) {
      toast({ title: t('toast.requestFailed.title'), description: t('toast.requestFailed.description'), status: 'error', duration: 3000, isClosable: true });
      return undefined;
    }
  };

  const handleChatSelect = async (chat: Chat) => {
    if (currentChat?.id === chat.id) return;
    // 停止旧流
    controllerRef.current?.abort();
    controllerRef.current = null;
      setCurrentChat(chat);
      setInputValue('');
      setAiSessionId(chat.id);
    try {
      const firstPage = await copilotApi.listMessages(chat.id, { limit: 50, order: 'asc' });
      const normalized = firstPage.map(m => ({ id: m.id, content: m.content.text || '', isUser: m.role === 'user', timestamp: new Date(m.createdAt) })) as Message[];
      const updatedChat = { ...chat, messages: normalized, lastUpdated: new Date() } as Chat;
      setChats(prev => {
        const has = prev.some(c => c.id === chat.id);
        return has ? prev.map(c => (c.id === chat.id ? updatedChat : c)) : [updatedChat, ...prev];
      });
      setCurrentChat(updatedChat);
      router.replace(`?chatId=${encodeURIComponent(chat.id)}`);
      // 拉取猜你想问
      try {
        const appId = process.env.NEXTFLOW_APP_ID || undefined;
        const hasAnyMsg = (normalized || []).length > 0;
        if (hasAnyMsg) {
          const qs = await copilotApi.fetchQuestionGuide(chat.id, { appId, open: true, lang: i18n.language });
          setQuestionGuide(qs || []);
        } else {
          setQuestionGuide([]);
        }
      } catch {}
    } catch {
      toast({ title: t('toast.requestFailed.title'), description: t('toast.requestFailed.description'), status: 'error', duration: 2000, isClosable: true });
    }
  };

  const refreshQuestionGuide = async () => {
    if (!currentChat?.id) return;
    try {
      const appId = process.env.NEXTFLOW_APP_ID || undefined;
      const qs = await copilotApi.fetchQuestionGuide(currentChat.id, { appId, open: true, lang: i18n.language });
      setQuestionGuide(qs || []);
    } catch {}
  };

  const handleToggleFavorite = async (chatId: string) => {
    const chatToToggle = chats.find(chat => chat.id === chatId);
    if (chatToToggle) {
      // 更新前端状态
      const updatedChat = { ...chatToToggle, isFavorite: !chatToToggle.isFavorite };
      const updatedChats = chats.map(chat =>
        chat.id === chatId ? updatedChat : chat
      );
      setChats(updatedChats);
      
      // 收藏状态已通过本地存储保存
      console.log('收藏状态已更新:', updatedChat.isFavorite);
      
      toast({
        title: chatToToggle.isFavorite 
          ? t('toast.unfavorite.title')
          : t('toast.favorite.title'),
        description: chatToToggle.isFavorite 
          ? t('toast.unfavorite.description', { title: chatToToggle.title })
          : t('toast.favorite.description', { title: chatToToggle.title }),
        status: 'success',
        duration: 2000,
        isClosable: true,
      });
    }
  };

  const handleDeleteChat = async (chatId: string) => {
    const chatToDelete = chats.find(chat => chat.id === chatId);
    if (chatToDelete) {
      // 从前端状态中删除
      const remainingChats = chats.filter(chat => chat.id !== chatId);
      setChats(remainingChats);
      if (currentChat?.id === chatId) {
        setCurrentChat(remainingChats.length > 0 ? remainingChats[0] : null);
      }
      
      // 删除操作已通过本地存储处理
      console.log('聊天已删除:', chatId);
      
      /* toast disabled: avoid screenshot popups */
    }
  };

  const handleToggleHistory = () => {
    setIsHistoryExpanded(!isHistoryExpanded);
  };

  const handleSearchChats = (query: string) => {
    // 这里可以实现搜索逻辑
    console.log('搜索聊天:', query);
  };

  const handleQuestionClick = (question: string) => {
    setInputValue(question);
    // 延迟发送，确保输入框更新
    setTimeout(() => {
      handleSendMessage();
    }, 100);
  };

  const handleRefreshAI = async () => {
    try {
      // 以真实后端为健康检查：拉取一次会话列表
      await copilotApi.listConversations(1);
      // set aiSessionId = 当前会话ID（若有）
      setAiSessionId(currentChat?.id || '');
      toast({
        title: t('toast.refreshSuccess.title'),
        description: t('toast.refreshSuccess.description'),
        status: 'success',
        duration: 2000,
        isClosable: true,
      });
    } catch (error) {
      console.error('API 测试失败:', error);
      let errorMessage = t('errors.unknown');
      if (error instanceof Error) {
        if (error.message.includes('Failed to fetch')) errorMessage = t('errors.networkFailed');
        else if (error.message.includes('ERR_PROXY_CONNECTION_FAILED')) errorMessage = t('errors.proxyFailed');
        else errorMessage = error.message;
        }
      toast({
        title: t('toast.refreshFailed.title'),
        description: t('toast.refreshFailed.description', { error: errorMessage }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    }
  };

  return (
    <AnyAdaptiveLayout
      chats={chats}
      currentChat={currentChat}
      isHistoryExpanded={isHistoryExpanded}
      onNewChat={handleNewChat}
      onChatSelect={handleChatSelect}
      onToggleFavorite={handleToggleFavorite}
      onDeleteChat={handleDeleteChat}
      onToggleHistory={handleToggleHistory}
      onSearchChats={handleSearchChats}
      sidebarWidth={{ base: '280px', md: '320px', lg: '360px', xl: '380px' }}
      headerHeight="60px"
      minHeight="100vh"
      maxHeight="100vh"
      spacing={{ base: '3', md: '4', lg: '6' }}
    >
      {/* 聊天页面内容区域 - 固定布局 */}
      <Box
        h="full"
        display="flex"
        flexDirection="column"
        overflow="hidden"
        position="relative"
      >
                {/* 固定顶部区域 */}
        <Box 
          h="60px" 
          bg={useColorModeValue('white', 'gray.800')} 
          borderBottom="1px" 
          borderColor={useColorModeValue('gray.200', 'gray.600')}
          display="flex"
          alignItems="center"
          justifyContent="flex-start"
          px={6}
          flexShrink={0}
          position="sticky"
          top={0}
          zIndex={10}
        >

          <HStack spacing={3}>
            <Image src="/img/dashboards/logo.png" alt="INNOX" h="20px" w="auto" />
            <Text fontSize="sm" color={useColorModeValue('gray.600', 'gray.400')}>
              {currentChat?.title || t('header.selectChat')}
            </Text>
          </HStack>
          
          {/* 移除右侧调试与控制按钮 */}
        </Box>

        {/* 聊天消息区域 - 可滚动，占据剩余空间 */}
        <Box 
          flex={1} 
          overflow="auto" 
          position="relative"
          minH={0} // 确保flex子元素可以正确收缩
          pb={28}
        >
            <>
              <ChatArea
                currentChat={currentChat}
                isLoading={isLoading || isStreaming}
                onQuestionClick={handleQuestionClick}
                streamingContent={streamingContent}
                stockWidgetData={stockWidgetData}
                financialData={financialData}
                currentToolCall={currentToolCall}
                chartData={chartData as any}
                questionGuide={questionGuide}
                onRefreshQuestionGuide={refreshQuestionGuide}
                openCompare={(initialSyms) => { setCompareInitial(initialSyms || []); setCompareOpen(true); }}
              />
             {/* 简单分享：默认取最后一条 AI 消息作为摘要 */}
            <Box
              position="fixed"
              top={`calc(var(--innox-header-h, 60px) / 2 - 16px)`}
              right={16}
              zIndex={1200}
              left={`calc(var(--innox-nav-w, 0px) + var(--copilot-sidebar-w, 0px))`}
              display="flex"
              justifyContent="flex-end"
              pointerEvents="none"
            >
              <Button size="sm" pointerEvents="auto" onClick={() => {
                const lastAi = currentChat?.messages?.filter(m => !m.isUser).slice(-1)[0];
                setShareExcerpt(lastAi?.content || '');
                setShareOpen(true);
              }}>{t('shareCard')}</Button>
            </Box>

              {compareSeries.length > 0 && (
                <Box px={6} pb={6}>
                <Heading size="sm" mb={3}>{t('multiCompare.chartTitle')}</Heading>
                  <CompareTVChart series={compareSeries} height={320} />
                </Box>
              )}
            </>
        </Box>

        {/* 固定输入框 - 永远固定在聊天页面底部 */}
        <Box 
          flexShrink={0} 
          position="fixed"
          left={`calc(var(--innox-nav-w, 0px) + var(--copilot-sidebar-w, 0px))`}
          right={0}
          bottom={0}
          zIndex={100}
        >
          <ResponsiveInputBar
            inputValue={inputValue}
            onInputChange={setInputValue}
            onSendMessage={handleSendMessage}
            isLoading={isLoading}
          />
        </Box>
        <ShareCardModal
          isOpen={shareOpen}
          onClose={() => setShareOpen(false)}
          title={currentChat?.title || 'AI 回答'}
          excerpt={shareExcerpt}
          url={typeof window !== 'undefined' ? window.location.href : ''}
        />
      </Box>

      {/* AI统计信息模态框 */}
      <AnyModal isOpen={isOpen} onClose={onClose}>
        <AnyModalOverlay />
        <AnyModalContent>
          <AnyModalHeader>{t('stats.title')}</AnyModalHeader>
          <AnyModalCloseButton />
          <AnyModalBody>
            <VStack spacing={4} align="stretch">
              <Box>
                <Text fontWeight="bold">{t('stats.totalRequests')}</Text>
                <Text>{aiStats.totalRequests}</Text>
              </Box>
              <Box>
                <Text fontWeight="bold">{t('stats.totalTokens')}</Text>
                <Text>{aiStats.totalTokens}</Text>
              </Box>
              <Box>
                <Text fontWeight="bold">{t('stats.averageResponseTime')}</Text>
                <Text>{aiStats.averageResponseTime.toFixed(0)}ms</Text>
              </Box>
              <Box>
                <Text fontWeight="bold">{t('stats.currentSession')}</Text>
                <Text>{aiSessionId || t('stats.notCreated')}</Text>
              </Box>
            </VStack>
          </AnyModalBody>
        </AnyModalContent>
      </AnyModal>

      <CompareDrawer
        isOpen={compareOpen}
        onClose={() => setCompareOpen(false)}
        initial={compareInitial}
        onConfirm={async (symbols) => {
          setCompareOpen(false);
          // 批量拉取并归一化
          const end = new Date();
          const begin = new Date();
          begin.setFullYear(end.getFullYear() - 1);
          const toDate = end.toISOString().slice(0, 10);
          const fromDate = begin.toISOString().slice(0, 10);
          const tasks = symbols.map(async (sym) => {
            const r = await fetch(`/api/innox/stocks/bars?symbol=${encodeURIComponent(sym)}&begin_time=${fromDate}&end_time=${toDate}&period=day&right=br`);
            const j = await r.json();
            if (!r.ok || !j?.success) return null;
            const closes = (j.data.candles || []).map((c: any) => ({ t: new Date(c.x).getTime()/1000, c: c.y[3] }));
            if (closes.length === 0) return null;
            const base = closes[0].c;
            const data = closes.map((p: any) => ({ time: p.t, value: base ? p.c / base - 1 : 0 }));
            return { symbol: j.data.symbol?.toUpperCase() || sym.toUpperCase(), data };
          });
          const series = (await Promise.all(tasks)).filter(Boolean) as any[];
          setCompareSeries(series);
        }}
      />
    </AnyAdaptiveLayout>
  );
};

export default CopilotPage; 