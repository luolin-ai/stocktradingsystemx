// 在文件頂部添加 dataLayer 的類型定義
declare global {
  interface Window {
    dataLayer: any[];
  }
}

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
import { useAuthContext } from '../../contexts/AuthContext';

// 会员方案数据
const membershipPlans = [
  {
    name: '基本賬戶',
    description: '適合初級用戶使用基本功能',
    features: [
      { text: '基礎數據分析', included: true },
      { text: '基本圖表功能', included: true },
      { text: '市場數據瀏覽', included: true },
      { text: '單一設備登錄', included: true },
      { text: '基礎技術支持', included: true },
      { text: '高級數據分析', included: false },
      { text: '實時市場數據', included: false },
      { text: '多設備同步', included: false },
      { text: 'AI交易助手', included: false },
    ],
    buttonText: '聯繫我們',
    buttonVariant: 'outline',
    popular: false,
  },
  {
    name: '專業賬戶',
    description: '適合個人投資者的專業選擇',
    features: [
      { text: '基礎數據分析', included: true },
      { text: '基本圖表功能', included: true },
      { text: '市場數據瀏覽', included: true },
      { text: '多設備同步', included: true },
      { text: '優先技術支持', included: true },
      { text: '高級數據分析', included: true },
      { text: '實時市場數據', included: true },
      { text: 'AI交易助手', included: false },
      { text: '專業交易策略', included: false },
    ],
    buttonText: '聯繫我們',
    buttonVariant: 'solid',
    popular: true,
  },
  {
    name: '企業賬戶',
    description: '專業交易團隊的最佳選擇',
    features: [
      { text: '基礎數據分析', included: true },
      { text: '基本圖表功能', included: true },
      { text: '市場數據瀏覽', included: true },
      { text: '無限設備同步', included: true },
      { text: 'VIP技術支持', included: true },
      { text: '高級數據分析', included: true },
      { text: '實時市場數據', included: true },
      { text: 'AI交易助手', included: true },
      { text: '專業交易策略', included: true },
    ],
    buttonText: '聯繫我們',
    buttonVariant: 'solid',
    popular: false,
  },
];

export default function PricingPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthContext();
  
  // 颜色模式
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const highlightColor = useColorModeValue('blue.50', 'blue.900');
  const textColor = useColorModeValue('gray.600', 'gray.400');
  const headingColor = useColorModeValue('gray.800', 'white');
  const popularBadgeBg = useColorModeValue('blue.500', 'blue.300');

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
            會員功能對比
          </Heading>
          <Text fontSize="xl" maxW="2xl" color={textColor}>
            我們提供多種會員方案，滿足不同交易者的需求。請聯繫管理員開通相應的會員權限。
          </Text>
          
          <Alert status="info" borderRadius="md">
            <AlertIcon />
            <Text>所有會員賬戶均需通過後臺管理員開設，無法自助註冊或升級。如需開通會員，請聯繫系統管理員。</Text>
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
                  推薦方案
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
            需要定制化解決方案？
          </Heading>
          <Text fontSize="lg" mb={6}>
            我們提供定制化的企業解決方案，滿足您團隊的特定需求
          </Text>
          <Button
            size="lg"
            colorScheme="blue"
            leftIcon={<MdStarBorder />}
            onClick={() => router.push('/contact')}
          >
            聯繫我們
          </Button>
        </Box>

        <VStack mt={16} spacing={4} textAlign="center">
          <Heading size="md">常見問題</Heading>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={8} maxW="container.lg">
            <Box>
              <Heading size="sm" mb={2}>如何開通會員賬戶？</Heading>
              <Text color={textColor}>請直接聯繫系統管理員，提供您的需求和相關信息，管理員將為您開通相應權限。</Text>
            </Box>
            <Box>
              <Heading size="sm" mb={2}>會員可以隨時取消嗎？</Heading>
              <Text color={textColor}>是的，您可以隨時聯繫管理員取消會員資格。</Text>
            </Box>
            <Box>
              <Heading size="sm" mb={2}>如何升級會員等級？</Heading>
              <Text color={textColor}>請聯繫系統管理員申請升級會員等級，管理員審核後會為您進行升級操作。</Text>
            </Box>
            <Box>
              <Heading size="sm" mb={2}>企業賬戶可以添加多少用戶？</Heading>
              <Text color={textColor}>企業賬戶可以根據需求定制用戶數量，請聯繫我們獲取詳細信息。</Text>
            </Box>
          </SimpleGrid>
        </VStack>
      </Container>
    </Box>
  );
} 