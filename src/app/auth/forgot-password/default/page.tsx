'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  Input,
  useColorModeValue,
  Text,
  useToast,
  VStack,
  FormErrorMessage,
  Icon,
  InputGroup,
  InputLeftElement,
} from '@chakra-ui/react';
import { MdEmail } from 'react-icons/md';
import { forgotPassword } from '../../../../utils/api/auth';
import DefaultAuth from '../../../../components/auth/variants/DefaultAuthLayout/page';

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  const router = useRouter();
  const toast = useToast();

  // Chakra color mode
  const textColor = useColorModeValue('navy.700', 'white');
  const textColorSecondary = 'gray.400';
  const brandStars = useColorModeValue('brand.500', 'brand.400');

  // 验证表单
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!email) {
      newErrors.email = '请输入邮箱地址';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = '请输入有效的邮箱地址';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // 处理提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const response = await forgotPassword({ email });

      if (response.success) {
        setIsSubmitted(true);
        toast({
          title: '重置链接已发送',
          description: '请检查您的邮箱以重置密码',
          status: 'success',
          duration: 5000,
          isClosable: true,
        });
      } else {
        toast({
          title: '发送失败',
          description: response.error || response.message || '发送重置链接失败',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: '发送失败',
        description: '网络错误，请稍后重试',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (isSubmitted) {
    return (
      <DefaultAuth illustrationBackground="/img/auth/auth.png">
        <Flex
          w="100%"
          maxW="max-content"
          mx={{ base: 'auto', lg: '0px' }}
          me="auto"
          h="100%"
          alignItems="start"
          justifyContent="center"
          mb={{ base: '30px', md: '60px', lg: '100px', xl: '60px' }}
          px={{ base: '25px', md: '0px' }}
          mt={{ base: '40px', lg: '16vh', xl: '22vh' }}
          flexDirection="column"
        >
          <Box me="auto" mb="34px" textAlign="center">
            <Heading
              color={textColor}
              fontSize={{ base: '3xl', md: '36px' }}
              mb="16px"
            >
              重置链接已发送
            </Heading>
            <Text
              color={textColorSecondary}
              fontSize="md"
              w={{ base: '100%', lg: '456px' }}
              maxW="100%"
            >
              我们已向 {email} 发送了密码重置链接。
              请检查您的邮箱并点击链接来重置密码。
            </Text>
          </Box>
          
          <VStack spacing={4} w="full">
            <Button
              colorScheme="brand"
              w="full"
              onClick={() => router.push('/auth/sign-in')}
            >
              返回登录
            </Button>
            
            <Button
              variant="outline"
              w="full"
              onClick={() => {
                setIsSubmitted(false);
                setEmail('');
              }}
            >
              重新发送
            </Button>
          </VStack>
        </Flex>
      </DefaultAuth>
    );
  }

  return (
    <DefaultAuth illustrationBackground="/img/auth/auth.png">
      <Flex
        w="100%"
        maxW="max-content"
        mx={{ base: 'auto', lg: '0px' }}
        me="auto"
        h="100%"
        alignItems="start"
        justifyContent="center"
        mb={{ base: '30px', md: '60px', lg: '100px', xl: '60px' }}
        px={{ base: '25px', md: '0px' }}
        mt={{ base: '40px', lg: '16vh', xl: '22vh' }}
        flexDirection="column"
      >
        <Box me="auto" mb="34px">
          <Heading
            color={textColor}
            fontSize={{ base: '3xl', md: '36px' }}
            mb="16px"
          >
            忘记密码？
          </Heading>
          <Text
            color={textColorSecondary}
            fontSize="md"
            w={{ base: '100%', lg: '456px' }}
            maxW="100%"
          >
            请输入您的邮箱地址，我们将向您发送密码重置链接。
          </Text>
        </Box>
        <Flex
          zIndex="2"
          direction="column"
          w={{ base: '100%', lg: '456px' }}
          maxW="100%"
          background="transparent"
          borderRadius="15px"
          mx={{ base: 'auto', lg: 'unset' }}
          me="auto"
          mb={{ base: '20px', md: 'auto' }}
          align="start"
        >
          <form onSubmit={handleSubmit}>
            <VStack spacing={6} w="full">
              <FormControl isInvalid={!!errors.email}>
                <FormLabel
                  display="flex"
                  ms="4px"
                  fontSize="sm"
                  fontWeight="500"
                  color={textColor}
                  mb="8px"
                >
                  邮箱地址<Text color={brandStars}>*</Text>
                </FormLabel>
                <InputGroup>
                  <InputLeftElement>
                    <Icon as={MdEmail} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    type="email"
                    placeholder="请输入您的邮箱地址"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    size="lg"
                  />
                </InputGroup>
                <FormErrorMessage>{errors.email}</FormErrorMessage>
              </FormControl>

              <Button
                type="submit"
                fontSize="sm"
                variant="brand"
                fontWeight="500"
                w="100%"
                h="50"
                isLoading={isLoading}
                loadingText="发送中..."
              >
                发送重置链接
              </Button>

              <Button
                variant="ghost"
                w="100%"
                onClick={() => router.push('/auth/sign-in')}
              >
                返回登录
              </Button>
            </VStack>
          </form>
        </Flex>
      </Flex>
    </DefaultAuth>
  );
}

export default ForgotPassword;
