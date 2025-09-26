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
  Checkbox,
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
} from '@chakra-ui/react';
import { MdEmail, MdLock, MdPerson, MdVisibility, MdVisibilityOff, MdCheckBox, MdCheckBoxOutlineBlank, MdBusinessCenter } from 'react-icons/md';
import DefaultAuth from '../../../components/auth/variants/DefaultAuthLayout/page';
import { useTranslation } from 'react-i18next';
import { signUp, signOut } from '@/lib/auth-client';

export default function InnoxSignUp() {
  const { t: t0, i18n } = useTranslation();
  const t = i18n.getFixedT(null, 'innox/signUp');

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    companyName: '',
    phone: '',
    agreeToTerms: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const router = useRouter();
  const toast = useToast();

  const textColor = useColorModeValue('navy.700', 'white');
  const textColorSecondary = 'gray.400';
  const textColorDetails = useColorModeValue('navy.700', 'secondaryGray.600');
  const textColorBrand = useColorModeValue('brand.500', 'white');

  const setField = (field: string, value: string | boolean) => setFormData(prev => ({ ...prev, [field]: value }));

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.firstName) newErrors.firstName = t('errors.firstName');
    if (!formData.lastName) newErrors.lastName = t('errors.lastName');

    if (!formData.email) newErrors.email = t('errors.emailRequired');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = t('errors.emailInvalid');

    if (!formData.password) newErrors.password = t('errors.passwordRequired');
    else if (formData.password.length < 6) newErrors.password = t('errors.passwordMin');

    if (!formData.confirmPassword) newErrors.confirmPassword = t('errors.confirmPasswordRequired');
    else if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = t('errors.passwordMismatch');

    if (!formData.companyName) newErrors.companyName = t('errors.companyNameRequired');
    if (!formData.phone) newErrors.phone = t('errors.phoneRequired');
    else if (!/^\+?[0-9\-()\s]{6,20}$/.test(formData.phone)) newErrors.phone = t('errors.phoneInvalid');
    if (!formData.agreeToTerms) newErrors.agreeToTerms = t('errors.agreeToTerms');

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      // 1) 使用 better-auth 注册（默认会自动登录）
      const fullName = `${formData.firstName} ${formData.lastName}`.trim();
      const { error } = await signUp.email({
        email: formData.email,
        password: formData.password,
        name: fullName,
      });
      if (error) {
        toast({ title: t('toasts.registerFailed.title'), description: error.message || t('toasts.registerFailed.desc'), status: 'error', duration: 3000, isClosable: true });
        return;
      }

      // 2) 同步扩展资料到我们的用户模型（需要已登录会话）
      await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: formData.firstName,
          lastName: formData.lastName,
          profile: { phone: formData.phone },
          companyName: formData.companyName,
        }),
      }).catch(() => {});

      toast({ title: t('toasts.registerSuccess.title'), description: t('toasts.registerSuccess.desc'), status: 'success', duration: 2500, isClosable: true });

      // 3) 根据业务：注册后不自动登录则手动登出并跳转登录页
      try { await signOut(); } catch {}
      router.push('/innox/sign-in');
    } catch (err) {
      toast({ title: t('toasts.registerFailed.title'), description: t('toasts.networkError'), status: 'error', duration: 3000, isClosable: true });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <DefaultAuth illustrationBackground="/img/auth/auth.png">
      <Flex maxW={{ base: '100%', md: 'max-content' }} w="100%" mx={{ base: 'auto', lg: '0px' }} me="auto" justifyContent="center" px={{ base: '20px', md: '0px' }} flexDirection="column">
        <Box me="auto">
          <Text color={textColor} fontSize="36px" fontWeight="bold" mb="10px">{t('title')}</Text>
          <Text mb="36px" ms="4px" color={textColorSecondary} fontWeight="400" fontSize="md">{t('subtitle')}</Text>
        </Box>

        <Flex zIndex="2" direction="column" w={{ base: '100%', md: 'max-content' }} maxW="100%" background="transparent" borderRadius="15px" mx={{ base: 'auto', lg: '0px' }} me="auto" mb={{ base: '20px', md: 'auto' }}>
          <Box mb={6} p={4} bg="blue.50" borderRadius="md" borderLeft="4px solid" borderColor="blue.500">
            <Text color="blue.700" fontSize="sm">{t('info.inviteNotice')}</Text>
          </Box>

          <form onSubmit={handleSubmit}>
            <VStack spacing={6} w="full">
              <HStack w="full" spacing={4}>
                <FormControl isInvalid={!!errors.firstName}>
                  <FormLabel>{t('form.firstName.label')}</FormLabel>
                  <InputGroup>
                    <InputLeftElement><Icon as={MdPerson} color="gray.400" /></InputLeftElement>
                    <Input type="text" placeholder={t('form.firstName.placeholder') as string} value={formData.firstName} onChange={(e) => setField('firstName', e.target.value)} />
                  </InputGroup>
                  <FormErrorMessage>{errors.firstName}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!errors.lastName}>
                  <FormLabel>{t('form.lastName.label')}</FormLabel>
                  <InputGroup>
                    <InputLeftElement><Icon as={MdPerson} color="gray.400" /></InputLeftElement>
                    <Input type="text" placeholder={t('form.lastName.placeholder') as string} value={formData.lastName} onChange={(e) => setField('lastName', e.target.value)} />
                  </InputGroup>
                  <FormErrorMessage>{errors.lastName}</FormErrorMessage>
                </FormControl>
              </HStack>

              <FormControl isInvalid={!!errors.email}>
                <FormLabel>{t('form.email.label')}</FormLabel>
                <InputGroup>
                  <InputLeftElement><Icon as={MdEmail} color="gray.400" /></InputLeftElement>
                  <Input type="email" placeholder={t('form.email.placeholder') as string} value={formData.email} onChange={(e) => setField('email', e.target.value)} />
                </InputGroup>
                <FormErrorMessage>{errors.email}</FormErrorMessage>
              </FormControl>

              <FormControl isInvalid={!!errors.companyName}>
                <FormLabel>{t('form.companyName.label')}</FormLabel>
                <InputGroup>
                  <InputLeftElement><Icon as={MdBusinessCenter} color="gray.400" /></InputLeftElement>
                  <Input type="text" placeholder={t('form.companyName.placeholder') as string} value={formData.companyName} onChange={(e) => setField('companyName', e.target.value)} />
                </InputGroup>
                <FormErrorMessage>{errors.companyName}</FormErrorMessage>
              </FormControl>

              <FormControl isInvalid={!!errors.phone}>
                <FormLabel>{t('form.phone.label')}</FormLabel>
                <InputGroup>
                  <InputLeftElement><Icon as={MdPerson} color="gray.400" /></InputLeftElement>
                  <Input type="tel" placeholder={t('form.phone.placeholder') as string} value={formData.phone} onChange={(e) => setField('phone', e.target.value)} />
                </InputGroup>
                <FormErrorMessage>{errors.phone}</FormErrorMessage>
              </FormControl>

              <FormControl isInvalid={!!errors.password}>
                <FormLabel>{t('form.password.label')}</FormLabel>
                <InputGroup>
                  <InputLeftElement><Icon as={MdLock} color="gray.400" /></InputLeftElement>
                  <Input type={showPassword ? 'text' : 'password'} placeholder={t('form.password.placeholder') as string} value={formData.password} onChange={(e) => setField('password', e.target.value)} />
                  <InputRightElement>
                    <Icon as={showPassword ? MdVisibility : MdVisibilityOff} color="gray.400" cursor="pointer" onClick={() => setShowPassword(!showPassword)} />
                  </InputRightElement>
                </InputGroup>
                <FormErrorMessage>{errors.password}</FormErrorMessage>
              </FormControl>

              <FormControl isInvalid={!!errors.confirmPassword}>
                <FormLabel>{t('form.confirmPassword.label')}</FormLabel>
                <InputGroup>
                  <InputLeftElement><Icon as={MdLock} color="gray.400" /></InputLeftElement>
                  <Input type={showConfirmPassword ? 'text' : 'password'} placeholder={t('form.confirmPassword.placeholder') as string} value={formData.confirmPassword} onChange={(e) => setField('confirmPassword', e.target.value)} />
                  <InputRightElement>
                    <Icon as={MdVisibility} color="gray.400" cursor="pointer" onClick={() => setShowConfirmPassword(!showConfirmPassword)} />
                  </InputRightElement>
                </InputGroup>
                <FormErrorMessage>{errors.confirmPassword}</FormErrorMessage>
              </FormControl>

              <FormControl isInvalid={!!errors.agreeToTerms}>
                <Checkbox id="agreeToTerms" checked={formData.agreeToTerms} defaultChecked={formData.agreeToTerms} onChange={(e) => setField('agreeToTerms', (e.target as HTMLInputElement).checked)} onBlur={() => {}} colorScheme="blue" size="md">
                  <Text color={textColorDetails} fontSize="sm">
                    {t('terms.prefix')}{' '}
                    <Link href="/terms" color={textColorBrand} fontWeight="semibold" _hover={{ textDecoration: 'underline' }}>{t('terms.terms')}</Link>
                    {' '}{t('terms.and')}{' '}
                    <Link href="/privacy" color={textColorBrand} fontWeight="semibold" _hover={{ textDecoration: 'underline' }}>{t('terms.privacy')}</Link>
                  </Text>
                </Checkbox>
                <FormErrorMessage>{errors.agreeToTerms}</FormErrorMessage>
              </FormControl>

              <Button type="submit" colorScheme="brand" w="100%" h="50px" mb="24px" mt="12px" isLoading={isLoading} loadingText={t('actions.registering') as string}>
                {t('actions.createAccount')}
              </Button>

              <Box textAlign="center">
                <Text color={textColorDetails}>
                  {t('login.prompt')}{' '}
                  <Link href="/innox/sign-in" color={textColorBrand} fontWeight="semibold" _hover={{ textDecoration: 'underline' }}>
                    {t('login.link')}
                  </Link>
                </Text>
              </Box>
            </VStack>
          </form>

          <Box mt={6} p={4} bg="gray.50" borderRadius="md">
            <Text fontSize="sm" color="gray.700"><strong>{t('notes.title')}</strong></Text>
            <Text fontSize="xs" color="gray.600" mt={2}>• {t('notes.invite')}</Text>
            <Text fontSize="xs" color="gray.600">• {t('notes.getInvite')}</Text>
            <Text fontSize="xs" color="gray.600">• {t('notes.company')}</Text>
            <Text fontSize="xs" color="gray.600">• {t('notes.inherit')}</Text>
          </Box>
        </Flex>
      </Flex>
    </DefaultAuth>
  );
} 