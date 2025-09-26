'use client';

import {
  Box,
  Flex,
  Text,
  VStack,
  HStack,
  Input,
  Button,
  IconButton,
  useColorModeValue,
  Card,
  CardBody,
  Avatar,
  Divider,
  Textarea,
} from '@chakra-ui/react';
import { useState } from 'react';
import { MdSend, MdSmartToy, MdPerson } from 'react-icons/md';

export default function CopilotInterface() {
  const [messages, setMessages] = useState([
    {
      id: 1,
      text: '您好！我是INNOX AI助手，有什么可以帮助您的吗？',
      sender: 'ai',
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');

  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');
  const brandColor = useColorModeValue('brand.500', 'brand.400');

  const handleSendMessage = () => {
    if (!inputValue.trim()) return;

    const newMessage = {
      id: messages.length + 1,
      text: inputValue,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages([...messages, newMessage]);
    setInputValue('');

    // 模拟AI回复
    setTimeout(() => {
      const aiResponse = {
        id: messages.length + 2,
        text: '我理解您的问题。让我为您提供一些建议和解决方案...',
        sender: 'ai',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, aiResponse]);
    }, 1000);
  };

  return (
    <Box p="20px" h="100%">
      <Flex direction="column" h="100%">
        {/* 标题 */}
        <Box mb="20px">
          <Text fontSize="2xl" fontWeight="bold" color={textColor}>
            INNOX Copilot
          </Text>
          <Text color="gray.500">
            您的智能AI助手，随时为您提供帮助
          </Text>
        </Box>

        {/* 聊天区域 */}
        <Card flex="1" bg={bgColor} border="1px" borderColor={borderColor} mb="20px">
          <CardBody p="20px">
            <VStack spacing="20px" align="stretch" h="100%" overflowY="auto">
              {messages.map((message) => (
                <Flex
                  key={message.id}
                  justify={message.sender === 'user' ? 'flex-end' : 'flex-start'}
                >
                  <HStack
                    spacing="12px"
                    maxW="70%"
                    align="flex-start"
                    direction={message.sender === 'user' ? 'row-reverse' : 'row'}
                  >
                    <Avatar
                      size="sm"
                      bg={message.sender === 'ai' ? brandColor : 'gray.500'}
                      icon={message.sender === 'ai' ? <MdSmartToy /> : <MdPerson />}
                    />
                    <Box
                      bg={message.sender === 'user' ? brandColor : 'gray.100'}
                      color={message.sender === 'user' ? 'white' : textColor}
                      p="12px 16px"
                      borderRadius="12px"
                      maxW="100%"
                    >
                      <Text fontSize="sm">{message.text}</Text>
                      <Text fontSize="xs" color="gray.400" mt="4px">
                        {message.timestamp.toLocaleTimeString()}
                      </Text>
                    </Box>
                  </HStack>
                </Flex>
              ))}
            </VStack>
          </CardBody>
        </Card>

        {/* 输入区域 */}
        <HStack spacing="12px">
          <Textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="输入您的问题..."
            resize="none"
            rows={3}
            bg={bgColor}
            borderColor={borderColor}
            _focus={{ borderColor: brandColor }}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
          />
          <IconButton
            aria-label="发送消息"
            icon={<MdSend />}
            colorScheme="brand"
            onClick={handleSendMessage}
            isDisabled={!inputValue.trim()}
          />
        </HStack>
      </Flex>
    </Box>
  );
} 