"use client";

import React, { useState, useEffect } from 'react';
import {
  Box,
  VStack,
  HStack,
  Input,
  IconButton,
  Text,
  InputGroup,
  InputLeftElement,
  useColorModeValue,
  useBreakpointValue,
  useToast,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { MdSend, MdSearch } from 'react-icons/md';
import { FixedInputBarProps } from '../types';

const ResponsiveInputBar: React.FC<FixedInputBarProps> = ({
  inputValue,
  onInputChange,
  onSendMessage,
  isLoading,
}) => {
  const { t } = useTranslation('innox/copilot');
  const toast = useToast();
  
  const bgColor = useColorModeValue('white', 'navy.800');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');
  const secondaryTextColor = useColorModeValue('secondaryGray.600', 'secondaryGray.400');
  
  // 响应式配置
  const padding = useBreakpointValue({ base: 3, md: 4, lg: 6 });
  const inputSize = useBreakpointValue({ base: 'md', md: 'lg' });
  const maxWidth = useBreakpointValue({ base: '100%', md: '800px', lg: '900px' });
  const inputHeight = useBreakpointValue({ base: '40px', md: '48px', lg: '56px' });

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (inputValue.trim()) {
        onSendMessage();
      } else {
        toast({
          title: t('input.pleaseInput'),
          description: t('input.pleaseInputQuestion'),
          status: 'warning',
          duration: 2000,
          isClosable: true,
        });
      }
    }
  };

  const handleSendClick = () => {
    if (inputValue.trim()) {
      onSendMessage();
    } else {
      toast({
        title: t('input.pleaseInput'),
        description: t('input.pleaseInputQuestion'),
        status: 'warning',
        duration: 2000,
        isClosable: true,
      });
    }
  };

  return (
    <Box
      bg={bgColor}
      borderTop="1px"
      borderColor={borderColor}
      p={padding}
      boxShadow="0 -2px 10px rgba(0, 0, 0, 0.1)"
      backdropFilter="blur(10px)"
      _dark={{
        boxShadow: '0 -2px 10px rgba(0, 0, 0, 0.3)',
        backdropFilter: 'blur(10px)',
      }}
      transition="all 0.3s ease"
      flexShrink={0}
    >
      <VStack spacing={3} maxW={maxWidth} mx="auto">
        {/* 输入框区域 */}
        <HStack spacing={3} w="full">
          <InputGroup size={inputSize}>
            <InputLeftElement pointerEvents="none">
              <MdSearch color={secondaryTextColor} />
            </InputLeftElement>
            <Input
              value={inputValue}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => onInputChange(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={t('input.placeholder')}
              bg={useColorModeValue('gray.50', 'navy.700')}
              border="1px"
              borderColor={useColorModeValue('gray.200', 'whiteAlpha.200')}
              _hover={{
                borderColor: useColorModeValue('gray.300', 'whiteAlpha.300'),
              }}
              _focus={{
                borderColor: 'brand.500',
                boxShadow: '0 0 0 1px var(--chakra-colors-brand-500)',
              }}
              _placeholder={{
                color: secondaryTextColor,
              }}
              h={inputHeight}
              fontSize="sm"
              disabled={isLoading}
            />
          </InputGroup>

          {/* 发送按钮 */}
          <IconButton
            aria-label={t('input.send')}
            icon={<MdSend />}
            size={inputSize}
            colorScheme="brand"
            onClick={handleSendClick}
            isLoading={isLoading}
            _hover={{
              transform: 'scale(1.05)',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
            }}
            _active={{
              transform: 'scale(0.95)',
            }}
            transition="all 0.2s ease"
          />
        </HStack>

        {/* 提示文字 */}
        <Text
          fontSize="xs"
          color={secondaryTextColor}
          textAlign="center"
          opacity={0.8}
        >
          {t('input.enterToSend')}
        </Text>
      </VStack>
    </Box>
  );
};

export default ResponsiveInputBar; 