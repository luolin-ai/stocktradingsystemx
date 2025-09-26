"use client";

import React from 'react';
import { Box, Text, Avatar, HStack, IconButton, useToast, useColorModeValue, Spacer, Code, Link as ChakraLink } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { MdContentCopy } from 'react-icons/md';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Message } from '../types';

interface MessageBubbleProps {
  message: Message;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const { t } = useTranslation('innox/copilot');
  const toast = useToast();
  const userBg = useColorModeValue('brand.500', 'brand.400');
  const userColor = useColorModeValue('white', 'navy.900');
  const aiBg = useColorModeValue('white', 'gray.700');
  const aiColor = useColorModeValue('secondaryGray.900', 'white');
  const codeBg = useColorModeValue('gray.50', 'gray.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      toast({ title: t('copy.success'), status: 'success', duration: 1200 });
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = message.content;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast({ title: t('copy.success'), status: 'success', duration: 1200 });
      } catch (e) {
        toast({ title: t('copy.failed'), description: t('copy.exception'), status: 'error', duration: 1500 });
      }
    }
  };

  if (message.isUser) {
    return (
      <HStack spacing={2} alignItems="start">
        <Spacer />
        <Box bg={userBg} color={userColor} p={3} borderRadius="md" maxW="60%">
          <Text fontSize="sm" whiteSpace="pre-wrap" wordBreak="break-word">{message.content}</Text>
        </Box>
        <Avatar size="sm" name="U" bg="gray.400" color="white" />
      </HStack>
    );
  }

  return (
    <HStack spacing={2} alignItems="start">
      <Avatar size="sm" name="AI" bg="brand.500" color="white" />
      <Box bg={aiBg} color={aiColor} p={3} borderRadius="md" maxW={{ base: '85%', md: '88%', lg: '92%' }} borderWidth="1px" borderColor={border}>
        <Box className="copilot-md" fontSize="sm">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ node, href, children, ...props }) => (
                <ChakraLink href={href as string} isExternal color="blue.500" {...props}>{children}</ChakraLink>
              ),
              h1: ({ node, ...props }) => <Text as="h1" fontSize="lg" fontWeight="bold" my={2} {...props} />,
              h2: ({ node, ...props }) => <Text as="h2" fontSize="md" fontWeight="bold" my={2} {...props} />,
              h3: ({ node, ...props }) => <Text as="h3" fontSize="md" fontWeight="semibold" my={2} {...props} />,
              p: ({ node, ...props }) => <Text as="p" my={1} lineHeight={1.7} {...props} />,
              code: ({ inline, className, children, ...props }: any) => {
                if (inline) {
                  return (
                    <Code bg={codeBg} px={1} py={0.5} borderRadius="4px" {...props}>
                      {children}
                    </Code>
                  );
                }
                return (
                  <Box as="pre" bg={codeBg} p={3} borderRadius="8px" overflow="auto">
                    <code className={className} {...props}>{children}</code>
                  </Box>
                );
              },
              blockquote: ({ node, ...props }) => (
                <Box borderLeftWidth="3px" borderColor={border} pl={2} my={2} color={useColorModeValue('gray.600','gray.300')} {...props} />
              ),
              table: ({ node, ...props }) => (
                <Box as="table" sx={{ borderCollapse: 'collapse' }} w="full" my={2} {...props} />
              ),
              th: ({ node, ...props }) => (
                <Box as="th" borderWidth="1px" borderColor={border} px={2} py={1} textAlign="left" fontWeight="bold" {...props} />
              ),
              td: ({ node, ...props }) => (
                <Box as="td" borderWidth="1px" borderColor={border} px={2} py={1} {...props} />
              ),
              ul: ({ node, ...props }) => <Box as="ul" pl={4} my={1} {...props} />,
              ol: ({ node, ...props }) => <Box as="ol" pl={4} my={1} {...props} />,
              li: ({ node, ...props }) => <Box as="li" my={0.5} {...props} />,          
            }}
          >
            {message.content || ''}
          </ReactMarkdown>
        </Box>
        <HStack justify="flex-end" mt={1}>
          <IconButton aria-label={t('copy.message')} icon={<MdContentCopy />} size="xs" variant="ghost" onClick={copy} />
        </HStack>
      </Box>
    </HStack>
  );
};

export default MessageBubble; 