'use client';
import React, { Component, ErrorInfo, ReactNode } from 'react';
import {
  Box,
  VStack,
  Heading,
  Text,
  Button,
  Icon,
} from '@chakra-ui/react';
import { MdError, MdRefresh } from 'react-icons/md';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: undefined });
  };

  public render() {
    if (this.state.hasError) {
      // 使用固定的颜色值，避免在类组件中使用Hooks
      return (
        <Box
          p={8}
          bg="white"
          border="1px"
          borderColor="gray.200"
          borderRadius="lg"
          textAlign="center"
          sx={{
            '@media (prefers-color-scheme: dark)': {
              bg: 'navy.800',
              borderColor: 'whiteAlpha.100',
            }
          }}
        >
          <VStack spacing={4}>
            <Icon as={MdError} w={12} h={12} color="red.500" />
            <Heading size="lg" color="gray.800">
              發生錯誤
            </Heading>
            <Text color="gray.600" maxW="400px">
              抱歉，應用程式發生了意外錯誤。請嘗試重新整理頁面或聯繫技術支援。
            </Text>
            <Button
              leftIcon={<MdRefresh />}
              colorScheme="brand"
              onClick={this.handleRetry}
            >
              重新嘗試
            </Button>
          </VStack>
        </Box>
      );
    }

    return this.props.children;
  }
} 