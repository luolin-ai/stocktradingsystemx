"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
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
} from "@chakra-ui/react";
import {
  MdEmail,
  MdLock,
  MdVisibility,
  MdVisibilityOff,
  MdCheckBox,
  MdCheckBoxOutlineBlank,
} from "react-icons/md";
import { useAuthContext } from "../../../contexts/AuthContext";
import DefaultAuth from "../../../components/auth/variants/DefaultAuthLayout/page";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../../../components/innox/LanguageSwitcher";
import INNOXThemeConfigurator from "../../../components/innox/INNOXThemeConfigurator";

const AnyTabs: any = Tabs;
const AnyPinInput: any = PinInput;

export default function InnoxSignIn() {
  const { t: t0, i18n } = useTranslation();
  const t = i18n.getFixedT(null, 'innox/signIn');
  const { login, isAuthenticated, isLoading, user } = useAuthContext();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoadingState, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tabIndex, setTabIndex] = useState(0);
  const [verificationCode, setVerificationCode] = useState("");
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  // Chakra color mode
  const textColor = useColorModeValue("navy.700", "white");
  const textColorSecondary = "gray.400";
  const textColorDetails = useColorModeValue("navy.700", "secondaryGray.600");
  const textColorBrand = useColorModeValue("brand.500", "white");
  const borderColor = useColorModeValue("secondaryGray.400", "whiteAlpha.100");
  const bgColor = useColorModeValue("white", "navy.800");
  const tabBg = useColorModeValue("gray.50", "navy.700");
  const activeTabBg = useColorModeValue("white", "navy.800");

  // If already logged in, redirect away from sign-in
  useEffect(() => {
    if (isLoading) return;
    if (isAuthenticated) {
      const target = user && (user.membershipStatus === 'pending' || user.membershipStatus === 'expired')
        ? '/innox/pending-approval'
        : '/innox/dashboard';
      router.replace(target);
    }
  }, [isAuthenticated, isLoading, user, router]);

  // 驗證表單
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!email) {
      newErrors.email = t("errors.emailRequired");
    } else if (!/^([^\s@])+@([^\s@]+)\.[^\s@]+$/.test(email)) {
      newErrors.email = t("errors.emailInvalid");
    }

    if (tabIndex === 0 && !password) {
      newErrors.password = t("errors.passwordRequired");
    } else if (tabIndex === 0 && password.length < 6) {
      newErrors.password = t("errors.passwordMin");
    }

    if (tabIndex === 1 && codeSent && (!verificationCode || verificationCode.length !== 6)) {
      newErrors.code = t("errors.codeInvalid");
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // 密碼登入
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const success = await login(email, password, rememberMe);

      if (success) {
        toast({
          title: t("toasts.loginSuccess.title"),
          description: t("toasts.loginSuccess.desc"),
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        // 若帶有 redirect 參數，優先按其跳轉；否則交由 AuthContext 根據角色（admin/user）跳轉
        const redir = searchParams?.get('redirect') || '';
        if (redir && redir.startsWith('/')) {
          const target = redir;
        try { router.replace(target); } catch {}
        // 轮询 /api/auth/profile，直到会话可见再强制跳转（避免中间件竞争）
        let tries = 0; const maxTries = 10; // ~2s
        const tick = async () => {
          tries++;
          try {
            const r = await fetch('/api/auth/profile', { credentials: 'include' as any } as any);
            if (r.ok) {
              if (typeof window !== 'undefined') window.location.assign(target);
              return;
            }
          } catch {}
          if (tries < maxTries) setTimeout(tick, 200);
          else { try { if (typeof window !== 'undefined') window.location.assign(target); } catch {} }
        };
        setTimeout(tick, 150);
        }
      } else {
        toast({
          title: t("toasts.loginFailed.title"),
          description: t("toasts.loginFailed.descEmailPassword"),
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: t("toasts.loginFailed.title"),
        description: t("toasts.networkError"),
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 發送驗證碼
  const handleSendCode = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrors({ email: t("errors.emailInvalid") });
      return;
    }

    setIsSendingCode(true);
    setErrors({});

    try {
      const response = await fetch("/api/auth/login-code/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (data.success) {
        setCodeSent(true);
        toast({
          title: t("toasts.codeSent.title"),
          description: t("toasts.codeSent.desc"),
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        toast({
          title: t("toasts.sendFailed.title"),
          description: data.error || t("toasts.sendFailed.desc"),
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: t("toasts.sendFailed.title"),
        description: t("toasts.networkError"),
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsSendingCode(false);
    }
  };

  // 驗證碼登入
  const handleCodeLogin = async () => {
    if (!validateForm()) {
      return;
    }

    setIsVerifyingCode(true);

    try {
      const response = await fetch("/api/auth/login-code/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          code: verificationCode,
          rememberMe,
        }),
      });

      const data = await response.json();

      if (data.success && data.data) {
        const success = await login(email, "temp-password", rememberMe);

        if (success) {
          toast({
            title: t("toasts.loginSuccess.title"),
            description: t("toasts.loginSuccess.desc"),
            status: "success",
            duration: 3000,
            isClosable: true,
          });
        } else {
          toast({
            title: t("toasts.loginFailed.title"),
            description: t("toasts.loginFailed.descCode"),
            status: "error",
            duration: 3000,
            isClosable: true,
          });
        }
      } else {
        toast({
          title: t("toasts.loginFailed.title"),
          description: data.error || t("toasts.codeInvalid"),
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: t("toasts.loginFailed.title"),
        description: t("toasts.networkError"),
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsVerifyingCode(false);
    }
  };

  return (
    <DefaultAuth illustrationBackground="/img/auth/auth.png">
      {/* 語言/主題設置已移至個人設置頁 */}

      <Flex
        maxW={{ base: "100%", md: "500px" }}
        w="100%"
        mx={{ base: "auto", lg: "0px" }}
        me="auto"
        justifyContent="center"
        px={{ base: "25px", md: "0px" }}
        flexDirection="column"
      >
        <Box mb={8} textAlign={{ base: "center", lg: "left" }}>
          <Center mb={4}>
            <Image src="/img/layout/ConfiguratorLogo.png" alt="INNOX Logo" height="50px" />
          </Center>
          <Text color={textColor} fontSize="2xl" fontWeight="bold" mb={2} textAlign="center">
            {t("title")}
          </Text>
          <Text color={textColorSecondary} fontWeight="400" fontSize="md" textAlign="center">
            {t("subtitle")}
          </Text>
        </Box>

        <Box bg={bgColor} borderRadius="2xl" boxShadow="lg" p={8} w="100%">
          <AnyTabs
            variant="unstyled"
            onChange={(index) => setTabIndex(index)}
            defaultIndex={tabIndex}
            isFitted
            width="100%"
          >
      <TabList bg={tabBg} borderRadius="full" p={1} mb={6} width="100%" justifyContent="center">
        <Tab
          borderRadius="full"
          _selected={{ bg: activeTabBg, color: textColorBrand, fontWeight: "600" }}
          _focus={{ boxShadow: "none" }}
          px={6}
          py={3}
          fontSize="sm"
          width="50%"
        >
          {t("tabs.password")}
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
          {t("tabs.code")}
        </Tab>
      </TabList>

      <TabPanels>
        <TabPanel p={0}>
          <form onSubmit={handlePasswordLogin}>
            <VStack spacing={6} w="full">
              <FormControl isInvalid={!!errors.email}>
                <FormLabel fontSize="sm" fontWeight="500">{t("form.email.label")}</FormLabel>
                <InputGroup>
                  <InputLeftElement>
                    <Icon as={MdEmail} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    type="email"
                    placeholder={t("form.email.placeholder") as string}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    size="md"
                    borderRadius="lg"
                  />
                </InputGroup>
                <FormErrorMessage>{errors.email}</FormErrorMessage>
              </FormControl>

              <FormControl isInvalid={!!errors.password}>
                <FormLabel fontSize="sm" fontWeight="500">{t("form.password.label")}</FormLabel>
                <InputGroup>
                  <InputLeftElement>
                    <Icon as={MdLock} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder={t("form.password.placeholder") as string}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    size="md"
                    borderRadius="lg"
                  />
                  <InputRightElement>
                    <Button variant="ghost" size="sm" onClick={() => setShowPassword(!showPassword)}>
                      <Icon as={showPassword ? MdVisibilityOff : MdVisibility} />
                    </Button>
                  </InputRightElement>
                </InputGroup>
                <FormErrorMessage>{errors.password}</FormErrorMessage>
              </FormControl>

              <HStack w="full" justify="space-between">
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={
                    rememberMe ? (
                      <Icon as={MdCheckBox} color="brand.500" />
                    ) : (
                      <Icon as={MdCheckBoxOutlineBlank} color="gray.400" />
                    )
                  }
                  onClick={() => setRememberMe(!rememberMe)}
                  fontWeight="normal"
                >
                  {t("rememberMe")}
                </Button>
                <Link href="/innox/forgot-password" color={textColorBrand} fontSize="sm" _hover={{ textDecoration: "underline" }}>
                  {t("forgotPassword")}
                </Link>
              </HStack>

              <Button
                type="submit"
                colorScheme="brand"
                size="lg"
                w="full"
                isLoading={isLoading}
                loadingText={t("actions.loginLoading") as string}
                borderRadius="lg"
                boxShadow="md"
              >
                {t("actions.login")}
              </Button>
            </VStack>
          </form>
        </TabPanel>

        <TabPanel p={0}>
          <VStack spacing={6} w="full">
            <FormControl isInvalid={!!errors.email}>
              <FormLabel fontSize="sm" fontWeight="500">{t("form.email.label")}</FormLabel>
              <InputGroup>
                <InputLeftElement>
                  <Icon as={MdEmail} color="gray.400" />
                </InputLeftElement>
                <Input
                  type="email"
                  placeholder={t("form.email.placeholder") as string}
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
                    {codeSent ? t("actions.sent") : t("actions.getCode")}
                  </Button>
                </InputRightElement>
              </InputGroup>
              <FormErrorMessage>{errors.email}</FormErrorMessage>
            </FormControl>

            {codeSent && (
              <FormControl isInvalid={!!errors.code}>
                <FormLabel fontSize="sm" fontWeight="500">{t("form.code.label")}</FormLabel>
                <Center>
                  <HStack spacing={3} justifyContent="center">
                          <AnyPinInput onChange={(v: string) => setVerificationCode(v)} otp size="lg">
                            <>
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                      <PinInputField borderColor={borderColor} borderRadius="md" />
                            </>
                          </AnyPinInput>
                  </HStack>
                </Center>
                <FormErrorMessage textAlign="center">{errors.code}</FormErrorMessage>
              </FormControl>
            )}

            <HStack w="full" justify="space-between">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={
                  rememberMe ? (
                    <Icon as={MdCheckBox} color="brand.500" />
                  ) : (
                    <Icon as={MdCheckBoxOutlineBlank} color="gray.400" />
                  )
                }
                onClick={() => setRememberMe(!rememberMe)}
                fontWeight="normal"
              >
                {t("rememberMe")}
              </Button>
              <Button variant="ghost" size="sm" onClick={handleSendCode} isDisabled={isSendingCode} color={textColorBrand}>
                {t("actions.resend")}
              </Button>
            </HStack>

            <Button
              colorScheme="brand"
              size="lg"
              w="full"
              onClick={handleCodeLogin}
              isLoading={isVerifyingCode}
              loadingText={t("actions.verifyingLoading") as string}
              isDisabled={!codeSent || verificationCode.length !== 6}
              borderRadius="lg"
              boxShadow="md"
            >
              {t("actions.verifyAndLogin")}
            </Button>
          </VStack>
        </TabPanel>
      </TabPanels>
          </AnyTabs>

          <Divider my={6} />

          {/* 註冊連結 */}
          <Box textAlign="center">
            <HStack justify="center">
              <Text color={textColorDetails}>{t("register.prompt")}</Text>
              <Link href="/innox/sign-up" color={textColorBrand} fontWeight="semibold" _hover={{ textDecoration: "underline" }}>
                {t("register.link")}
              </Link>
            </HStack>
          </Box>
        </Box>

        <Text fontSize="xs" color={textColorSecondary} textAlign="center" mt={6}>
          {t("footer.copy")}
        </Text>
      </Flex>
    </DefaultAuth>
  );
} 