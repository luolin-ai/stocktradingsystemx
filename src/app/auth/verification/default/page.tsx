'use client'
/*!
  _   _  ___  ____  ___ ________  _   _   _   _ ___   ____  ____   ___  
 | | | |/ _ \|  _ \|_ _|__  / _ \| \ | | | | | |_ _| |  _ \|  _ \ / _ \ 
 | |_| | | | | |_) || |  / / | | |  \| | | | | || |  | |_) | |_) | | | |
 |  _  | |_| |  _ < | | / /| |_| | |\  | | |_| || |  |  __/|  _ <| |_| |
 |_| |_|\___/|_| \_\___/____\___/|_| \_|  \___/|___| |_|   |_| \_\\___/ 
                                                                                                                                                                                                                                                                                                                                       
=========================================================
* Horizon UI Dashboard PRO - v1.0.0
=========================================================

* Product Page: https://www.horizon-ui.com/pro/
* Copyright 2022 Horizon UI (https://www.horizon-ui.com/)

* Designed and Coded by Simmmple

=========================================================

* The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

*/

// Chakra imports
import {
  Box,
  Button,
  Flex,
  FormControl,
  PinInput,
  PinInputField,
  Heading,
  Text,
  useColorModeValue,
  HStack,
  useToast,
  VStack,
} from '@chakra-ui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import DefaultAuth from '../../../../components/auth/variants/DefaultAuthLayout/page';
import React, { useState, useEffect } from 'react';

export default function EmailVerification() {
  const [verificationCode, setVerificationCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  // Chakra color mode
  const textColor = useColorModeValue('navy.700', 'white');
  const textColorDetails = useColorModeValue('navy.700', 'secondaryGray.600');
  const textColorSecondary = 'gray.400';
  const textColorBrand = useColorModeValue('brand.500', 'white');
  const borderColor = useColorModeValue('secondaryGray.400', 'whiteAlpha.100');

  useEffect(() => {
    // 从URL参数中获取邮箱地址
    const emailParam = searchParams.get('email');
    if (emailParam) {
      setEmail(emailParam);
    } else {
      // 如果没有邮箱参数，重定向回注册页面
      toast({
        title: '缺少必要参数',
        description: '请重新注册以获取验证码',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      router.push('/auth/sign-up');
    }
  }, [searchParams, router, toast]);

  // 处理验证码提交
  const handleVerify = async () => {
    if (verificationCode.length !== 6) {
      setError('请输入6位验证码');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          code: verificationCode
        }),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: '验证成功',
          description: '您的邮箱已验证成功',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        // 验证成功后重定向到登录页面
        setTimeout(() => {
          router.push('/auth/sign-in');
        }, 1500);
      } else {
        setError(data.error || '验证码无效，请重试');
        toast({
          title: '验证失败',
          description: data.error || '验证码无效，请重试',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (err) {
      setError('网络错误，请稍后重试');
      toast({
        title: '验证失败',
        description: '网络错误，请稍后重试',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 处理重新发送验证码
  const handleResendCode = async () => {
    if (!email) {
      setError('邮箱地址无效');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: '验证码已发送',
          description: '新的验证码已发送到您的邮箱',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      } else {
        setError(data.error || '发送验证码失败，请重试');
        toast({
          title: '发送失败',
          description: data.error || '发送验证码失败，请重试',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (err) {
      setError('网络错误，请稍后重试');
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
        mb={{ base: '30px', md: '60px', lg: '90px', xl: '60px' }}
        px={{ base: '25px', md: '0px' }}
        mt={{ base: '40px', lg: '14vh', xl: '22vh' }}
        flexDirection="column"
      >
        <Box me="auto" mb="34px">
          <Heading
            color={textColor}
            fontSize="36px"
            mb="16px"
            mx={{ base: 'auto', lg: 'unset' }}
            textAlign={{ base: 'center', lg: 'left' }}
          >
            邮箱验证
          </Heading>
          <Text
            color={textColorSecondary}
            fontSize="md"
            maxW={{ base: '95%', md: '100%' }}
            mx={{ base: 'auto', lg: 'unset' }}
            textAlign={{ base: 'center', lg: 'left' }}
          >
            {email ? `请输入发送到 ${email} 的6位验证码` : '请输入验证码完成注册'}
          </Text>
        </Box>
        <Flex
          zIndex="2"
          direction="column"
          w={{ base: '100%', md: '425px' }}
          maxW="100%"
          background="transparent"
          borderRadius="15px"
          mx={{ base: 'auto', lg: 'unset' }}
          me="auto"
          mb={{ base: '20px', md: 'auto' }}
        >
          <FormControl>
            <VStack spacing={6} align="stretch">
              <HStack justifyContent="center">
                <PinInput
                  size="lg"
                  placeholder=""
                  otp
                  onChange={(value) => setVerificationCode(value)}
                  isInvalid={!!error}
                >
                  <PinInputField borderColor={borderColor} mr="6px" />
                  <PinInputField borderColor={borderColor} mr="6px" />
                  <PinInputField borderColor={borderColor} mr="6px" />
                  <PinInputField borderColor={borderColor} mr="6px" />
                  <PinInputField borderColor={borderColor} mr="6px" />
                  <PinInputField borderColor={borderColor} />
                </PinInput>
              </HStack>

              {error && (
                <Text color="red.500" fontSize="sm" textAlign="center">
                  {error}
                </Text>
              )}

              <Button
                fontSize="md"
                variant="brand"
                fontWeight="500"
                w="100%"
                h="50"
                mb="24px"
                onClick={handleVerify}
                isLoading={isLoading}
                loadingText="验证中..."
              >
                验证邮箱
              </Button>

              <HStack justifyContent="center">
                <Text color={textColorDetails} fontWeight="400" fontSize="sm">
                  没有收到验证码？
                </Text>
                <Button
                  variant="link"
                  color={textColorBrand}
                  onClick={handleResendCode}
                  isLoading={isLoading}
                  loadingText="发送中..."
                  fontSize="sm"
                  fontWeight="500"
                >
                  重新发送
                </Button>
              </HStack>

              <Button
                variant="outline"
                onClick={() => router.push('/auth/sign-in')}
                fontSize="sm"
                fontWeight="500"
                w="100%"
                h="50"
              >
                返回登录
              </Button>
            </VStack>
          </FormControl>
        </Flex>
      </Flex>
    </DefaultAuth>
  );
}
