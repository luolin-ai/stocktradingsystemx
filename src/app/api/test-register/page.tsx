'use client';

import React, { useState } from 'react';
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Input,
  VStack,
  Text,
  useToast,
  Container,
  Heading,
  Code,
} from '@chakra-ui/react';

export default function TestRegister() {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const toast = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      console.log('🔄 发送注册请求...');
      
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      setResult(data);
      
      console.log('📡 注册响应:', data);

      if (data.success) {
        toast({
          title: '注册成功',
          description: data.message,
          status: 'success',
          duration: 5000,
          isClosable: true,
        });
      } else {
        toast({
          title: '注册失败',
          description: data.error,
          status: 'error',
          duration: 5000,
          isClosable: true,
        });
      }
    } catch (error) {
      console.error('❌ 注册错误:', error);
      toast({
        title: '注册失败',
        description: '网络错误，请稍后重试',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Container maxW="md" py={10}>
      <VStack spacing={6}>
        <Heading>注册测试页面</Heading>
        
        <Box as="form" w="full" onSubmit={handleSubmit}>
          <VStack spacing={4}>
            <FormControl>
              <FormLabel>姓</FormLabel>
              <Input
                value={formData.firstName}
                onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                placeholder="请输入姓"
              />
            </FormControl>

            <FormControl>
              <FormLabel>名</FormLabel>
              <Input
                value={formData.lastName}
                onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                placeholder="请输入名"
              />
            </FormControl>

            <FormControl>
              <FormLabel>邮箱</FormLabel>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                placeholder="请输入邮箱"
              />
            </FormControl>

            <FormControl>
              <FormLabel>密码</FormLabel>
              <Input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                placeholder="请输入密码"
              />
            </FormControl>

            <Button
              type="submit"
              colorScheme="blue"
              w="full"
              isLoading={isLoading}
              loadingText="注册中..."
            >
              测试注册
            </Button>
          </VStack>
        </Box>

        {result && (
          <Box w="full" p={4} border="1px" borderColor="gray.200" borderRadius="md">
            <Text fontWeight="bold" mb={2}>注册结果:</Text>
            <Code p={2} borderRadius="md" display="block" whiteSpace="pre-wrap">
              {JSON.stringify(result, null, 2)}
            </Code>
          </Box>
        )}

        <Text fontSize="sm" color="gray.600">
          这个页面用于测试注册 API 是否正常工作
        </Text>
      </VStack>
    </Container>
  );
} 