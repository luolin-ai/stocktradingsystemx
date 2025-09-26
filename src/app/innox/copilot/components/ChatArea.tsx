"use client";

import React, { useRef, useEffect } from 'react';
import {
  Box,
  VStack,
  HStack,
  Avatar,
  Card,
  CardBody,
  Text,
  Spinner,
  useColorModeValue,
  Flex,
  Heading,
  Button,
  ButtonGroup,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { ChatIcon } from '@chakra-ui/icons';
import MessageBubble from './MessageBubble';
import WelcomeScreen from './WelcomeScreen';
import { ChatAreaProps } from '../types';
import KLineChart from './KLineChart';

// 临时类型定义
interface FinancialData { }
interface NextFlowToolCall { }
interface ChartData { }
interface StockWidgetData { }

const ChatArea: React.FC<ChatAreaProps> = ({
  currentChat,
  isLoading,
  onQuestionClick,
  streamingContent,
  stockWidgetData,
  financialData,
  currentToolCall,
  chartData,
  openCompare,
  questionGuide,
  onRefreshQuestionGuide,
}) => {
  const { t } = useTranslation('innox/copilot');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const cardBg = useColorModeValue('white', 'gray.700');
  const secondaryTextColor = useColorModeValue('secondaryGray.600', 'secondaryGray.400');
  const bgColor = useColorModeValue('gray.50', 'gray.900');

  useEffect(() => {
    scrollToBottom();
  }, [currentChat?.messages]);

  const scrollToBottom = () => {
    const el = containerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  };

  const hasAssistantLive = !!currentChat?.messages?.some(m => m.id === 'assistant_live');

  if (!currentChat || currentChat.messages.length === 0) {
    return (
      <Box 
        h="full" 
        overflowY="auto" 
        p={8} 
        display="flex" 
        flexDirection="column"
        justifyContent="center"
        alignItems="center"
        position="relative"
        bg={bgColor}
        minH={0}
      >
        <WelcomeScreen onQuestionClick={onQuestionClick} />
      </Box>
    );
  }

  return (
    <Box 
      ref={containerRef}
      h="full" 
      overflowY="auto" 
      p={8} 
      display="flex" 
      flexDirection="column"
      position="relative"
      bg={bgColor}
      minH={0}
    >
      <VStack spacing={4} align="stretch" pb={4} flex={1}>
        {currentChat.messages.map((message) => (
          <Box key={message.id}>
            <MessageBubble message={message} />
          </Box>
        ))}
        
        {isLoading && !hasAssistantLive && !streamingContent && (
          <HStack justify="flex-start">
            <Avatar size="sm" name="AI" bg="brand.500" />
            <Card>
              <CardBody p={3}>
                <HStack>
                  <Spinner size="sm" />
                  <Text fontSize="sm" color={secondaryTextColor}>
                    {t('thinking')}
                  </Text>
                </HStack>
              </CardBody>
            </Card>
          </HStack>
        )}
        
        {streamingContent && !hasAssistantLive && (
          <HStack justify="flex-start" w="100%">
            <Avatar size="sm" name="AI" bg="brand.500" />
            <Card w="auto" maxW="90%">
              <CardBody p={3}>
                <Text fontSize="sm" whiteSpace="pre-wrap" wordBreak="break-word">
                  {streamingContent}
                </Text>
                {isLoading && (
                  <Flex mt={2} alignItems="center">
                    <Spinner size="xs" mr={2} />
                    <Text fontSize="xs" color={secondaryTextColor}>
                      {t('generating')}
                    </Text>
                  </Flex>
                )}
              </CardBody>
            </Card>
          </HStack>
        )}

        {/* 财务数据显示 */}
        {financialData && (
          <HStack justify="flex-start" w="100%">
            <Avatar size="sm" name="AI" bg="brand.500" />
            <Box w="100%" maxW="90%">
              <Card>
                <CardBody>
                  <Text fontSize="sm" fontWeight="bold" mb={2}>
                    {financialData.company_name} ({financialData.symbol}) {t('financialData.title')}
                  </Text>
                  <Text fontSize="sm" color={secondaryTextColor}>
                    {t('financialData.loaded')}
                  </Text>
                </CardBody>
              </Card>
            </Box>
          </HStack>
        )}

        {/* 工具调用状态显示 */}
        {currentToolCall && (
          <HStack justify="flex-start" w="100%">
            <Avatar size="sm" name="AI" bg="brand.500" />
            <Card w="auto" maxW="90%">
              <CardBody p={3}>
                <HStack>
                  <Spinner size="sm" />
                  <Text fontSize="sm" color={secondaryTextColor}>
                    {currentToolCall.status === 'running' 
                      ? `${currentToolCall.name || t('toolCall.defaultName')} ${t('toolCall.executing')}`
                      : t('toolCall.executingTool', { toolName: currentToolCall.toolName, functionName: currentToolCall.functionName })
                    }
                  </Text>
                </HStack>
              </CardBody>
            </Card>
          </HStack>
        )}
        
        {/* 股票K线图显示 */}
        {chartData && chartData.candles?.length > 0 && (
          <HStack justify="flex-start" w="100%">
            <Avatar size="sm" name="AI" bg="brand.500" />
            <Box w="100%" maxW="95%">
              <Card>
                <CardBody>
                  <Heading size="sm" mb={3}>{chartData.symbol.toUpperCase()} {t('chart.historyKLine')}</Heading>
                  <KLineChart symbol={chartData.symbol} candles={chartData.candles as any} volumes={chartData.volumes as any} />
                  <ButtonGroup mt={3} size="sm">
                    <Button onClick={() => onQuestionClick(`${chartData.symbol} ${t('multiCompare.analysisPrompt')}`)}>{t('chart.aiAnalysis')}</Button>
                    <Button variant="outline" onClick={() => openCompare?.([chartData.symbol])}>{t('chart.addToCompare')}</Button>
                  </ButtonGroup>
                  <HStack mt={2} spacing={2} wrap="wrap">
                    <Button size="xs" variant="ghost" onClick={() => onQuestionClick(`${chartData.symbol} ${t('quick.keyLevels', { defaultValue: '未来一周关键支撑与压力在哪里？' })}`)}>{t('quick.keyLevelsLabel', { defaultValue: '关键位' })}</Button>
                    <Button size="xs" variant="ghost" onClick={() => onQuestionClick(`${chartData.symbol} ${t('quick.volumePrice', { defaultValue: '近期成交量与价格的背离情况？' })}`)}>{t('quick.volumePriceLabel', { defaultValue: '量价关系' })}</Button>
                    <Button size="xs" variant="ghost" onClick={() => onQuestionClick(`${chartData.symbol} ${t('quick.reversal', { defaultValue: '是否存在趋势反转的信号？' })}`)}>{t('quick.reversalLabel', { defaultValue: '反转信号' })}</Button>
                  </HStack>
                </CardBody>
              </Card>
            </Box>
          </HStack>
        )}

        {/* 猜你想问 */}
        {currentChat?.messages?.length > 0 && (
          <HStack justify="flex-start" w="100%">
            <Avatar size="sm" name="AI" bg="brand.500" />
            <Card w="auto" maxW="95%">
              <CardBody p={3}>
                <Heading size="xs" mb={2}>{t('guide.title', { defaultValue: '猜你想问' })}</Heading>
                <HStack spacing={2} wrap="wrap">
                  {Array.isArray(questionGuide) && questionGuide.length > 0 ? (
                    questionGuide.slice(0, 6).map((q, idx) => (
                      <Button key={idx} size="xs" variant="outline" onClick={() => onQuestionClick(q)}>
                        {q}
                      </Button>
                    ))
                  ) : (
                    <Text fontSize="xs" color={secondaryTextColor}>{t('guide.empty', { defaultValue: '暂无建议' })}</Text>
                  )}
                  {onRefreshQuestionGuide && (
                    <Button size="xs" variant="ghost" onClick={() => onRefreshQuestionGuide()}>{t('guide.refresh', { defaultValue: '换一批' })}</Button>
                  )}
                </HStack>
              </CardBody>
            </Card>
          </HStack>
        )}
        
        <div ref={messagesEndRef} />
      </VStack>
    </Box>
  );
};

export default ChatArea; 