'use client';
import React from 'react';
import {
  Center,
  Spinner,
  Text,
  VStack,
  useColorModeValue,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

interface LoadingSpinnerProps {
  message?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export default function LoadingSpinner({ 
  message, 
  size = 'lg' 
}: LoadingSpinnerProps) {
  const { t } = useTranslation();
  const textColor = useColorModeValue('gray.600', 'gray.300');

  return (
    <Center h="200px">
      <VStack spacing={4}>
        <Spinner
          thickness="4px"
          speed="0.65s"
          emptyColor="gray.200"
          color="brand.500"
          size={size}
        />
        <Text color={textColor} fontSize="sm">
          {message || t('innox.messages.loading')}
        </Text>
      </VStack>
    </Center>
  );
} 