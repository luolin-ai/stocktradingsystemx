'use client';

import React, { useEffect } from 'react';
import {
  Box,
  Button,
  Container,
  Flex,
  Heading,
  Text,
  Stack,
  VStack,
  HStack,
  SimpleGrid,
  Icon,
  useColorModeValue,
  Badge,
  Divider,
  List,
  ListItem,
  ListIcon,
  Alert,
  AlertIcon,
} from '@chakra-ui/react';
import { MdCheckCircle, MdCancel, MdStarBorder, MdInfo } from 'react-icons/md';
import { useRouter } from 'next/navigation';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useTranslation } from 'react-i18next';

export default function PricingPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthContext();
  const { t } = useTranslation('innox/pricing');
  
  // 颜色模式
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const highlightColor = useColorModeValue('blue.50', 'blue.900');
  const textColor = useColorModeValue('gray.600', 'gray.400');
  const headingColor = useColorModeValue('gray.800', 'white');
  const popularBadgeBg = useColorModeValue('blue.500', 'blue.300');

  // 会员方案数据
  const membershipPlans = [
    {
      name: t('basic.title'),
      description: t('basic.description'),
      features: [
        { text: t('features.basicDataAnalysis'), included: true },
        { text: t('features.basicChartFunctions'), included: true },
        { text: t('features.marketDataBrowsing'), included: true },
        { text: t('features.singleDeviceLogin'), included: true },
        { text: t('features.basicTechnicalSupport'), included: true },
        { text: t('features.advancedDataAnalysis'), included: false },
        { text: t('features.realTimeMarketData'), included: false },
        { text: t('features.multiDeviceSync'), included: false },
        { text: t('features.aiTradingAssistant'), included: false },
      ],
      buttonText: t('contactUs'),
      buttonVariant: 'outline',
      popular: false,
    },
    {
      name: t('professional.title'),
      description: t('professional.description'),
      features: [
        { text: t('features.basicDataAnalysis'), included: true },
        { text: t('features.basicChartFunctions'), included: true },
        { text: t('features.marketDataBrowsing'), included: true },
        { text: t('features.multiDeviceSync'), included: true },
        { text: t('features.prioritySupport'), included: true },
        { text: t('features.advancedDataAnalysis'), included: true },
        { text: t('features.realTimeMarketData'), included: true },
        { text: t('features.aiTradingAssistant'), included: false },
        { text: t('features.professionalTradingStrategies'), included: false },
      ],
      buttonText: t('contactUs'),
      buttonVariant: 'solid',
      popular: true,
    },
    {
      name: t('enterprise.title'),
      description: t('enterprise.description'),
      features: [
        { text: t('features.basicDataAnalysis'), included: true },
        { text: t('features.basicChartFunctions'), included: true },
        { text: t('features.marketDataBrowsing'), included: true },
        { text: t('features.unlimitedDeviceSync'), included: true },
        { text: t('features.vipSupport'), included: true },
        { text: t('features.advancedDataAnalysis'), included: true },
        { text: t('features.realTimeMarketData'), included: true },
        { text: t('features.aiTradingAssistant'), included: true },
        { text: t('features.professionalTradingStrategies'), included: true },
      ],
      buttonText: t('contactUs'),
      buttonVariant: 'solid',
      popular: false,
    },
  ];

  // 处理联系我们按钮点击事件
  const handleContactUs = () => {
    router.push('/contact');
  };

  useEffect(() => {
    // 页面浏览事件跟踪
    if (typeof window !== 'undefined' && window.dataLayer) {
      window.dataLayer.push({
        event: 'view_pricing'
      });
    }
  }, []);

  return (
    <Box py={12}>
      <Container maxW="container.xl">
        <VStack spacing={8} textAlign="center" mb={12}>
          <Heading as="h1" size="2xl" color={headingColor}>
            {t('pageTitle')}
          </Heading>
          <Text fontSize="xl" maxW="2xl" color={textColor}>
            {t('pageDescription')}
          </Text>
          
          <Alert status="info" borderRadius="md">
            <AlertIcon />
            <Text>{t('adminNotice')}</Text>
          </Alert>
        </VStack>

        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={10} alignItems="flex-start">
          {membershipPlans.map((plan) => (
            <Box
              key={plan.name}
              bg={plan.popular ? highlightColor : bgColor}
              border="1px"
              borderColor={borderColor}
              rounded="lg"
              shadow={plan.popular ? 'md' : 'sm'}
              position="relative"
              overflow="hidden"
            >
              {plan.popular && (
                <Badge
                  position="absolute"
                  top={0}
                  right={0}
                  transform="translate(30%, -30%) rotate(45deg)"
                  px={8}
                  py={1}
                  bg={popularBadgeBg}
                  color="white"
                  fontSize="xs"
                  fontWeight="bold"
                >
                  {t('recommendedPlan')}
                </Badge>
              )}
              
              <Box p={8}>
                <VStack spacing={4} align="flex-start">
                  <Heading size="md">{plan.name}</Heading>
                  <Text color={textColor}>{plan.description}</Text>
                </VStack>
                
                <Button
                  mt={8}
                  w="full"
                  colorScheme="blue"
                  variant={plan.buttonVariant}
                  onClick={handleContactUs}
                  leftIcon={<MdInfo />}
                >
                  {plan.buttonText}
                </Button>
                
                <Divider my={8} />
                
                <List spacing={3}>
                  {plan.features.map((feature, index) => (
                    <ListItem key={index}>
                      <HStack>
                        <ListIcon 
                          as={feature.included ? MdCheckCircle : MdCancel} 
                          color={feature.included ? 'green.500' : 'red.500'} 
                        />
                        <Text color={feature.included ? headingColor : textColor}>
                          {feature.text}
                        </Text>
                      </HStack>
                    </ListItem>
                  ))}
                </List>
              </Box>
            </Box>
          ))}
        </SimpleGrid>

        <Box mt={20} p={8} bg={highlightColor} rounded="lg" textAlign="center">
          <Heading size="lg" mb={4}>
            {t('customSolution.title')}
          </Heading>
          <Text fontSize="lg" mb={6}>
            {t('customSolution.description')}
          </Text>
          <Button
            size="lg"
            colorScheme="blue"
            leftIcon={<MdStarBorder />}
            onClick={() => router.push('/contact')}
          >
            {t('contactUs')}
          </Button>
        </Box>

        <VStack mt={16} spacing={4} textAlign="center">
          <Heading size="md">{t('faq.title')}</Heading>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={8} maxW="container.lg">
            <Box>
              <Heading size="sm" mb={2}>{t('faq.howToActivate.question')}</Heading>
              <Text color={textColor}>{t('faq.howToActivate.answer')}</Text>
            </Box>
            <Box>
              <Heading size="sm" mb={2}>{t('faq.canCancel.question')}</Heading>
              <Text color={textColor}>{t('faq.canCancel.answer')}</Text>
            </Box>
            <Box>
              <Heading size="sm" mb={2}>{t('faq.howToUpgrade.question')}</Heading>
              <Text color={textColor}>{t('faq.howToUpgrade.answer')}</Text>
            </Box>
            <Box>
              <Heading size="sm" mb={2}>{t('faq.enterpriseUsers.question')}</Heading>
              <Text color={textColor}>{t('faq.enterpriseUsers.answer')}</Text>
            </Box>
          </SimpleGrid>
        </VStack>
      </Container>
    </Box>
  );
} 