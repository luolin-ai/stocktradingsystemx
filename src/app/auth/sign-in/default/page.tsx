'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box,
  Flex,
  FormControl,
  FormLabel,
  Input,
  Button,
  Text,
  Link,
  useToast,
  VStack,
  HStack,
  Divider,
  Icon,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  FormErrorMessage,
  useColorModeValue,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  PinInput,
  PinInputField,
  Image,
  Center,
} from '@chakra-ui/react';
import { MdEmail, MdLock, MdVisibility, MdVisibilityOff, MdCheckBox, MdCheckBoxOutlineBlank } from 'react-icons/md';
import { login } from '../../../../utils/api/auth';
import { setAuthToken } from '../../../../utils/api/request';
import DefaultAuth from '../../../../components/auth/variants/DefaultAuthLayout/page';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tabIndex, setTabIndex] = useState(0);
  const [verificationCode, setVerificationCode] = useState('');
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);

  const router = useRouter();
  const toast = useToast();

  // Chakra color mode
  const textColor = useColorModeValue('navy.700', 'white');
  const textColorSecondary = 'gray.400';
  const textColorDetails = useColorModeValue('navy.700', 'secondaryGray.600');
  const textColorBrand = useColorModeValue('brand.500', 'white');
  const borderColor = useColorModeValue('secondaryGray.400', 'whiteAlpha.100');
  const bgColor = useColorModeValue('white', 'navy.800');
  const tabBg = useColorModeValue('gray.50', 'navy.700');
  const activeTabBg = useColorModeValue('white', 'navy.800');

  // 验证表单
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!email) {
      newErrors.email = '请输入邮箱地址';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = '请输入有效的邮箱地址';
    }

    if (tabIndex === 0 && !password) {
      newErrors.password = '请输入密码';
    } else if (tabIndex === 0 && password.length < 6) {
      newErrors.password = '密码长度至少6位';
    }

    if (tabIndex === 1 && codeSent && (!verificationCode || verificationCode.length !== 6)) {
      newErrors.code = '请输入6位验证码';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // 处理密码登录
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const response = await login({
        email,
        password,
        rememberMe
      });

      if (response.success && response.data) {
        // 保存令牌
        setAuthToken(response.data.token, rememberMe);
        
        // 显示成功消息
        toast({
          title: '登录成功',
          description: '欢迎回来！',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });

        // 重定向到INNOX仪表板
        router.push('/innox/dashboard');
      } else {
        // 显示错误消息
        toast({
          title: '登录失败',
          description: response.error || response.message || '邮箱或密码错误',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: '登录失败',
        description: '网络错误，请稍后重试',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 发送验证码
  const handleSendCode = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrors({ email: '请输入有效的邮箱地址' });
      return;
    }

    setIsSendingCode(true);
    setErrors({});

    try {
      const response = await fetch('/api/auth/login-code/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (data.success) {
        setCodeSent(true);
        toast({
          title: '验证码已发送',
          description: '请查看您的邮箱',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      } else {
        toast({
          title: '发送失败',
          description: data.error || '发送验证码失败，请稍后重试',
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
      setIsSendingCode(false);
    }
  };

  // 验证码登录
  const handleCodeLogin = async () => {
    if (!validateForm()) {
      return;
    }

    setIsVerifyingCode(true);

    try {
      const response = await fetch('/api/auth/login-code/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          code: verificationCode,
          rememberMe
        }),
      });

      const data = await response.json();

      if (data.success && data.data) {
        // 保存令牌
        setAuthToken(data.data.token, rememberMe);
        
        // 显示成功消息
        toast({
          title: '登录成功',
          description: '欢迎回来！',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });

        // 重定向到INNOX仪表板
        router.push('/innox/dashboard');
      } else {
        // 显示错误消息
        toast({
          title: '登录失败',
          description: data.error || '验证码无效',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: '登录失败',
        description: '网络错误，请稍后重试',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const renderTabs = () => (
    <>
      <TabList 
        bg={tabBg} 
        borderRadius="full" 
        p={1} 
        mb={6}
        width="100%"
        justifyContent="center"
      >
        <Tab 
          borderRadius="full" 
          _selected={{ bg: activeTabBg, color: textColorBrand, fontWeight: "600" }}
          _focus={{ boxShadow: "none" }}
          px={6}
          py={3}
          fontSize="sm"
          width="50%"
        >
          密码登录
        </Tab>
        <Tab 
          borderRadius="full" 
          _selected={{ bg: activeTabBg, color: textColorBrand, fontWeight: "600" }}
          _focus={{ boxShadow: "none" }}
          px={6}
          py={3}
          fontSize="sm"
          width="50%"
        >
          验证码登录
        </Tab>
      </TabList>

      <TabPanels>
        {/* 密码登录面板 */}
        <TabPanel p={0}>
          <form onSubmit={handlePasswordLogin}>
            <VStack spacing={6} w="full">
              {/* 邮箱输入 */}
              <FormControl isInvalid={!!errors.email}>
                <FormLabel fontSize="sm" fontWeight="500">邮箱地址</FormLabel>
                <InputGroup>
                  <InputLeftElement>
                    <Icon as={MdEmail} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    type="email"
                    placeholder="请输入邮箱地址"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    size="md"
                    borderRadius="lg"
                  />
                </InputGroup>
                <FormErrorMessage>{errors.email}</FormErrorMessage>
              </FormControl>

              {/* 密码输入 */}
              <FormControl isInvalid={!!errors.password}>
                <FormLabel fontSize="sm" fontWeight="500">密码</FormLabel>
                <InputGroup>
                  <InputLeftElement>
                    <Icon as={MdLock} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="请输入密码"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    size="md"
                    borderRadius="lg"
                  />
                  <InputRightElement>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      <Icon as={showPassword ? MdVisibilityOff : MdVisibility} />
                    </Button>
                  </InputRightElement>
                </InputGroup>
                <FormErrorMessage>{errors.password}</FormErrorMessage>
              </FormControl>

              {/* 记住我和忘记密码 */}
              <HStack w="full" justify="space-between">
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={
                    rememberMe ? 
                    <Icon as={MdCheckBox} color="brand.500" /> : 
                    <Icon as={MdCheckBoxOutlineBlank} color="gray.400" />
                  }
                  onClick={() => setRememberMe(!rememberMe)}
                  fontWeight="normal"
                >
                  记住我
                </Button>
                <Link
                  href="/auth/forgot-password"
                  color={textColorBrand}
                  fontSize="sm"
                  _hover={{ textDecoration: "underline" }}
                >
                  忘记密码？
                </Link>
              </HStack>

              {/* 登录按钮 */}
              <Button
                type="submit"
                colorScheme="brand"
                size="lg"
                w="full"
                isLoading={isLoading}
                loadingText="登录中..."
                borderRadius="lg"
                boxShadow="md"
              >
                登录
              </Button>
            </VStack>
          </form>
        </TabPanel>

        {/* 验证码登录面板 */}
        <TabPanel p={0}>
          <VStack spacing={6} w="full">
            {/* 邮箱输入 */}
            <FormControl isInvalid={!!errors.email}>
              <FormLabel fontSize="sm" fontWeight="500">邮箱地址</FormLabel>
              <InputGroup>
                <InputLeftElement>
                  <Icon as={MdEmail} color="gray.400" />
                </InputLeftElement>
                <Input
                  type="email"
                  placeholder="请输入邮箱地址"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  size="md"
                  borderRadius="lg"
                />
                <InputRightElement width="4.5rem">
                  <Button
                    h="1.75rem"
                    size="sm"
                    onClick={handleSendCode}
                    isLoading={isSendingCode}
                    isDisabled={codeSent && !isSendingCode}
                    colorScheme={codeSent ? "gray" : "brand"}
                    variant={codeSent ? "outline" : "solid"}
                  >
                    {codeSent ? '已发送' : '获取验证码'}
                  </Button>
                </InputRightElement>
              </InputGroup>
              <FormErrorMessage>{errors.email}</FormErrorMessage>
            </FormControl>

            {/* 验证码输入 */}
            {codeSent && (
              <FormControl isInvalid={!!errors.code}>
                <FormLabel fontSize="sm" fontWeight="500">验证码</FormLabel>
                <Center>
                  <HStack spacing={3} justifyContent="center">
                    <PinInput 
                      onChange={setVerificationCode}
                      otp
                      size="lg"
                    >
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                    </PinInput>
                  </HStack>
                </Center>
                <FormErrorMessage textAlign="center">{errors.code}</FormErrorMessage>
              </FormControl>
            )}

            {/* 记住我 */}
            <HStack w="full" justify="space-between">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={
                  rememberMe ? 
                  <Icon as={MdCheckBox} color="brand.500" /> : 
                  <Icon as={MdCheckBoxOutlineBlank} color="gray.400" />
                }
                onClick={() => setRememberMe(!rememberMe)}
                fontWeight="normal"
              >
                记住我
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSendCode}
                isDisabled={isSendingCode}
                color={textColorBrand}
              >
                重新发送
              </Button>
            </HStack>

            {/* 登录按钮 */}
            <Button
              colorScheme="brand"
              size="lg"
              w="full"
              onClick={handleCodeLogin}
              isLoading={isVerifyingCode}
              loadingText="验证中..."
              isDisabled={!codeSent || verificationCode.length !== 6}
              borderRadius="lg"
              boxShadow="md"
            >
              验证并登录
            </Button>
          </VStack>
        </TabPanel>
      </TabPanels>
    </>
  );

  return (
    <DefaultAuth illustrationBackground="/img/auth/auth.png">
      <Flex
        maxW={{ base: "100%", md: "500px" }}
        w="100%"
        mx={{ base: "auto", lg: "0px" }}
        me="auto"
        justifyContent="center"
        px={{ base: "25px", md: "0px" }}
        flexDirection="column"
      >
        <Box 
          mb={8} 
          textAlign={{ base: "center", lg: "left" }}
        >
          <Center mb={4}>
            <Image 
              src="/img/layout/ConfiguratorLogo.png" 
              alt="INNOX Logo" 
              height="50px"
            />
          </Center>
          <Text 
            color={textColor} 
            fontSize="2xl" 
            fontWeight="bold" 
            mb={2}
            textAlign="center"
          >
            欢迎回来
          </Text>
          <Text
            color={textColorSecondary}
            fontWeight="400"
            fontSize="md"
            textAlign="center"
          >
            请登录您的账户继续访问
          </Text>
        </Box>
        
        <Box
          bg={bgColor}
          borderRadius="2xl"
          boxShadow="lg"
          p={8}
          w="100%"
        >
          <Tabs 
            variant="unstyled" 
            onChange={(index) => setTabIndex(index)} 
            defaultIndex={tabIndex}
            isFitted
            width="100%"
          >
            {renderTabs()}
          </Tabs>

          <Divider my={6} />

          {/* 注册链接 */}
          <Box textAlign="center">
            <Text color={textColorDetails}>
              还没有账户？{' '}
              <Link
                href="/innox/sign-up"
                color={textColorBrand}
                fontWeight="semibold"
                _hover={{ textDecoration: "underline" }}
              >
                立即注册
              </Link>
            </Text>
          </Box>
        </Box>
        
        <Text
          fontSize="xs"
          color={textColorSecondary}
          textAlign="center"
          mt={6}
        >
          © 2025 INNOX Trading System. All Rights Reserved.
        </Text>
      </Flex>
    </DefaultAuth>
  );
}
