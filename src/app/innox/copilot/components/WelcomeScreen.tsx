"use client";

import React from 'react';
import {
  VStack,
  Text,
  Button,
  Box,
  useColorModeValue,
  Divider,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { WelcomeScreenProps } from '../types';

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onQuestionClick }) => {
  const { t } = useTranslation('innox/copilot');
  
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const secondaryTextColor = useColorModeValue('secondaryGray.600', 'secondaryGray.400');
  const brand = useColorModeValue('brand.500', 'brand.400');
  const hoverBg = useColorModeValue('brand.50', 'whiteAlpha.100');
  const cardBg = useColorModeValue('white', 'navy.700');
  const borderSubtle = useColorModeValue('blackAlpha.100', 'whiteAlpha.200');

  const suggestedQuestions = [
    t('suggestions.questions.0'),
    t('suggestions.questions.1'),
    t('suggestions.questions.2'),
    t('suggestions.questions.3'),
  ];

  return (
    <VStack spacing={10} align="center" maxW="1040px" mx="auto" justify="center" h="full" position="relative">
      {/* 背景柔和裝飾 */}
      <Box position="absolute" inset={0} pointerEvents="none" opacity={0.4}
        bgGradient={useColorModeValue(
          'radial(closest-side at 50% 30%, rgba(126,87,194,0.08), transparent 70%)',
          'radial(closest-side at 50% 30%, rgba(126,87,194,0.12), transparent 70%)'
        )}
      />

      {/* 放大的歡迎語（品牌漸變） */}
      <Text
        fontSize={{ base: '2xl', md: '4xl' }}
        fontWeight="extrabold"
        textAlign="center"
        bgGradient={`linear(to-r, ${brand}, ${useColorModeValue('#7C3AED','#9F7AEA')})`}
        bgClip="text"
        letterSpacing="wide"
      >
        {t('welcome')}
      </Text>

      {/* 分隔標題：建議問題 */}
      <Box w="full" px={{ base: 4, md: 8 }}>
        <Box display="flex" alignItems="center" gap={3}>
          <Divider flex={1} borderColor={borderSubtle} />
          <Text fontSize="sm" color={secondaryTextColor} whiteSpace="nowrap">
            {t('suggestions.title')}
          </Text>
          <Divider flex={1} borderColor={borderSubtle} />
        </Box>
      </Box>

      {/* 建議問題（紫色邊框膠囊 + 卡片效果） */}
      <Box display="grid" gridTemplateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={5} w="full" px={{ base: 2, md: 6 }}>
        {suggestedQuestions.map((question, index) => (
          <Button
            key={index}
            variant="outline"
            size="lg"
            justifyContent="flex-start"
            h="auto"
            px={6}
            py={5}
            borderRadius="full"
            borderWidth="1.5px"
            borderColor={brand}
            bg={cardBg}
            boxShadow={useColorModeValue('0 2px 10px rgba(0,0,0,0.04)','0 2px 10px rgba(0,0,0,0.3)')}
            _hover={{ bg: hoverBg, transform: 'translateY(-1px)' }}
            _active={{ transform: 'translateY(0)' }}
            transition="all .15s ease"
            onClick={() => onQuestionClick(question)}
          >
            <Text fontSize="sm" color={textColor}>{question}</Text>
          </Button>
        ))}
      </Box>
    </VStack>
  );
};

export default WelcomeScreen; 