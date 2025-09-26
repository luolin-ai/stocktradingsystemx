"use client";

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Box, Button, Flex, HStack, Input, Tag, Text, Textarea, VStack } from '@chakra-ui/react';

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export default function InnoxChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const suggestions = useMemo(
    () => [
      '帮我搜索美股 SOXL 的基本信息',
      '查询 SOXL 2025-07-02 到 2025-08-01 的日线与指标',
      '对比英伟达与台积电的近期走势与成交量',
      '列出半导体板块近期涨幅领先的标的',
    ],
    []
  );

  const send = useCallback(async () => {
    if (!input.trim()) return;
    const token = localStorage.getItem('auth-token') || sessionStorage.getItem('auth-token');
    const userMsg: ChatMessage = { role: 'user', content: input.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    try {
      const resp = await fetch('/api/innox/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: userMsg.content, sessionId }),
      });
      const data = await resp.json();
      if (data.success) {
        setSessionId(data.data.sessionId);
        const reply: ChatMessage = { role: 'assistant', content: data.data.reply };
        setMessages(prev => [...prev, reply]);
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: `错误: ${data.error || '请求失败'}` }]);
      }
    } catch (err: any) {
      setMessages(prev => [...prev, { role: 'assistant', content: `网络错误: ${err?.message || err}` }]);
    } finally {
      setLoading(false);
    }
  }, [input, sessionId]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!loading) void send();
      }
    },
    [loading, send]
  );

  const startNewChat = useCallback(() => {
    setSessionId(null);
    setMessages([]);
    setInput('');
  }, []);

  const containerRef = useRef<HTMLDivElement | null>(null);

  return (
    <Flex direction="column" maxW="900px" mx="auto" py={8} px={4} gap={4} ref={containerRef}>
      <Flex align="center" justify="space-between">
        <Text fontSize="2xl" fontWeight="bold">INNOX AI 聊天</Text>
        <HStack spacing={2}>
          <Button size="sm" variant="outline" onClick={startNewChat} isDisabled={loading}>新对话</Button>
        </HStack>
      </Flex>

      <HStack spacing={2} wrap="wrap">
        {suggestions.map((s, i) => (
          <Tag
            key={i}
            size="md"
            colorScheme="blue"
            cursor="pointer"
            onClick={() => setInput(s)}
          >
            {s}
          </Tag>
        ))}
      </HStack>

      <VStack align="stretch" spacing={3} borderWidth="1px" borderRadius="lg" p={4} minH="420px">
        {messages.map((m, idx) => (
          <Box key={idx} bg={m.role === 'user' ? 'blue.50' : 'gray.50'} p={3} borderRadius="md">
            <Text fontSize="sm" color="gray.500">{m.role}</Text>
            <Text whiteSpace="pre-wrap">{m.content}</Text>
          </Box>
        ))}
        {messages.length === 0 && (
          <Text color="gray.500">输入问题开始对话，例如：帮我分析本周纳斯达克走势。</Text>
        )}
      </VStack>

      <Flex gap={2} align="flex-end">
        <Textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="输入你的问题...（Enter 发送，Shift+Enter 换行）"
          onKeyDown={onKeyDown}
          rows={3}
        />
        <Button colorScheme="blue" onClick={send} isLoading={loading} isDisabled={!input.trim()}>
          发送
        </Button>
      </Flex>
    </Flex>
  );
} 