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
import DefaultAuth from '../../../components/auth/variants/DefaultAuthLayout/page';
import { useTranslation } from 'react-i18next';

export default function InnoxForgotPassword() {
  const { t } = useTranslation('innox/forgotPassword');

  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  const router = useRouter();
  const toast = useToast();

  const textColor = useColorModeValue('navy.700', 'white');
  const textColorSecondary = 'gray.400';
  const brandStars = useColorModeValue('brand.500', 'brand.400');

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!email) newErrors.email = t('errors.emailRequired');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = t('errors.emailInvalid');
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (data.success) {
        setIsSubmitted(true);
        toast({ title: t('toasts.sent.title'), description: t('toasts.sent.desc'), status: 'success', duration: 5000, isClosable: true });
      } else {
        toast({ title: t('toasts.failed.title'), description: data.error || data.message || t('toasts.failed.desc'), status: 'error', duration: 3000, isClosable: true });
      }
    } catch (err) {
      toast({ title: t('toasts.failed.title'), description: t('toasts.networkError'), status: 'error', duration: 3000, isClosable: true });
    } finally {
      setIsLoading(false);
    }
  };

  if (isSubmitted) {
    return (
      <DefaultAuth illustrationBackground="/img/auth/auth.png">
        <Flex w="100%" maxW="max-content" mx={{ base: 'auto', lg: '0px' }} me="auto" h="100%" alignItems="start" justifyContent="center" mb={{ base: '30px', md: '60px', lg: '100px', xl: '60px' }} px={{ base: '25px', md: '0px' }} mt={{ base: '40px', lg: '16vh', xl: '22vh' }} flexDirection="column">
          <Box me="auto" mb="34px" textAlign="center">
            <Heading color={textColor} fontSize={{ base: '3xl', md: '36px' }} mb="16px">{t('submitted.title')}</Heading>
            <Text color={textColorSecondary} fontSize="md" w={{ base: '100%', lg: '456px' }} maxW="100%">{t('submitted.desc', { email })}</Text>
          </Box>
          <VStack spacing={4} w="full">
            <Button colorScheme="brand" w="full" onClick={() => router.push('/innox/sign-in')}>{t('actions.backToLogin')}</Button>
            <Button variant="outline" w="full" onClick={() => { setIsSubmitted(false); setEmail(''); }}>{t('actions.resend')}</Button>
          </VStack>
        </Flex>
      </DefaultAuth>
    );
  }

  return (
    <DefaultAuth illustrationBackground="/img/auth/auth.png">
      <Flex w="100%" maxW="max-content" mx={{ base: 'auto', lg: '0px' }} me="auto" h="100%" alignItems="start" justifyContent="center" mb={{ base: '30px', md: '60px', lg: '100px', xl: '60px' }} px={{ base: '25px', md: '0px' }} mt={{ base: '40px', lg: '16vh', xl: '22vh' }} flexDirection="column">
        <Box me="auto" mb="34px">
          <Heading color={textColor} fontSize={{ base: '3xl', md: '36px' }} mb="16px">{t('title')}</Heading>
          <Text color={textColorSecondary} fontSize="md" w={{ base: '100%', lg: '456px' }} maxW="100%">{t('subtitle')}</Text>
        </Box>
        <Flex zIndex="2" direction="column" w={{ base: '100%', lg: '456px' }} maxW="100%" background="transparent" borderRadius="15px" mx={{ base: 'auto', lg: 'unset' }} me="auto" mb={{ base: '20px', md: 'auto' }} align="start">
          <form onSubmit={handleSubmit}>
            <VStack spacing={6} w="full">
              <FormControl isInvalid={!!errors.email}>
                <FormLabel display="flex" ms="4px" fontSize="sm" fontWeight="500" color={textColor} mb="8px">{t('form.email.label')}<Text as="span" color={brandStars}>*</Text></FormLabel>
                <InputGroup>
                  <InputLeftElement><Icon as={MdEmail} color="gray.400" /></InputLeftElement>
                  <Input type="email" placeholder={t('form.email.placeholder') as string} value={email} onChange={(e) => setEmail(e.target.value)} size="lg" />
                </InputGroup>
                <FormErrorMessage>{errors.email}</FormErrorMessage>
              </FormControl>

              <Button type="submit" fontSize="sm" variant="brand" fontWeight="500" w="100%" h="50" isLoading={isLoading} loadingText={t('actions.sending') as string}>{t('actions.sendReset')}</Button>

              <Button variant="ghost" w="100%" onClick={() => router.push('/innox/sign-in')}>{t('actions.backToLogin')}</Button>
            </VStack>
          </form>
        </Flex>
      </Flex>
    </DefaultAuth>
  );
} 