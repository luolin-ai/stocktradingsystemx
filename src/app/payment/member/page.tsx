'use client';

import React, { useState } from 'react';
import {
  Box,
  Button,
  Container,
  Flex,
  Heading,
  Text,
  VStack,
  HStack,
  SimpleGrid,
  FormControl,
  FormLabel,
  Input,
  Select,
  Radio,
  RadioGroup,
  Stack,
  Divider,
  useColorModeValue,
  Image,
  useToast,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
} from '@chakra-ui/react';
import { useRouter } from 'next/navigation';
import { useAuthContext } from '../../../contexts/AuthContext';

export default function MemberPaymentPage() {
  const router = useRouter();
  const toast = useToast();
  const { user, isAuthenticated } = useAuthContext();
  
  const [paymentMethod, setPaymentMethod] = useState('alipay');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    cardNumber: '',
    cardHolder: '',
    expiryDate: '',
    cvv: '',
    contactPhone: '',
    contactEmail: user?.email || '',
  });

  // 颜色模式
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const textColor = useColorModeValue('gray.600', 'gray.400');
  const headingColor = useColorModeValue('gray.800', 'white');

  // 如果用户未登录，重定向到登录页面
  React.useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/sign-in/default');
    }
  }, [isAuthenticated, router]);

  // 如果用户已经是会员或订阅账户，显示提示
  if (user && (user.membershipType === 'member' || user.membershipType === 'subscription')) {
    return (
      <Container maxW="container.md" py={12}>
        <Alert
          status="info"
          variant="subtle"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
          textAlign="center"
          height="200px"
          rounded="md"
        >
          <AlertIcon boxSize="40px" mr={0} />
          <AlertTitle mt={4} mb={1} fontSize="lg">
            您已经是{user.membershipType === 'member' ? '会员账户' : '订阅账户'}
          </AlertTitle>
          <AlertDescription maxWidth="sm">
            您当前已经拥有{user.membershipType === 'subscription' ? '更高级的' : ''}会员权限，无需再次购买会员账户。
          </AlertDescription>
          <Button mt={4} onClick={() => router.push('/innox/dashboard')}>
            返回仪表盘
          </Button>
        </Alert>
      </Container>
    );
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // 这里应该调用实际的支付API
      // 模拟API调用
      await new Promise(resolve => setTimeout(resolve, 1500));

      // 支付成功后，调用会员升级API
      const response = await fetch('/api/payment/upgrade-membership', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('auth-token') || sessionStorage.getItem('auth-token')}`,
        },
        body: JSON.stringify({
          membershipType: 'member',
          paymentMethod,
          amount: 299,
        }),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: '支付成功',
          description: '您已成功升级为会员账户',
          status: 'success',
          duration: 5000,
          isClosable: true,
        });
        
        // 重定向到成功页面
        router.push('/payment/success?type=member');
      } else {
        throw new Error(data.error || '支付失败');
      }
    } catch (error) {
      console.error('支付失败:', error);
      toast({
        title: '支付失败',
        description: error instanceof Error ? error.message : '处理您的支付时出现问题，请稍后重试',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Container maxW="container.lg" py={12}>
      <VStack spacing={8} mb={12}>
        <Heading as="h1" size="xl" color={headingColor}>
          升级到会员账户
        </Heading>
        <Text fontSize="lg" color={textColor} textAlign="center">
          解锁高级功能，提升您的交易体验
        </Text>
      </VStack>

      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={10}>
        {/* 支付表单 */}
        <Box
          as="form"
          onSubmit={handleSubmit}
          bg={bgColor}
          p={8}
          rounded="lg"
          shadow="base"
          borderWidth="1px"
          borderColor={borderColor}
        >
          <VStack spacing={6} align="stretch">
            <Heading size="md" mb={4}>
              支付详情
            </Heading>

            <Box bg="blue.50" p={4} rounded="md">
              <HStack justify="space-between">
                <Text fontWeight="bold">会员账户 - 月付</Text>
                <Text fontWeight="bold">¥299.00</Text>
              </HStack>
              <Text fontSize="sm" color="gray.600" mt={2}>
                立即支付后，您的账户将立即升级为会员账户，有效期30天
              </Text>
            </Box>

            <Divider />

            <FormControl id="paymentMethod">
              <FormLabel>选择支付方式</FormLabel>
              <RadioGroup value={paymentMethod} onChange={setPaymentMethod}>
                <Stack direction="row" spacing={5} wrap="wrap">
                  <Radio value="alipay">
                    <HStack>
                      <Image src="/img/payment/alipay.png" alt="支付宝" boxSize="24px" />
                      <Text>支付宝</Text>
                    </HStack>
                  </Radio>
                  <Radio value="wechat">
                    <HStack>
                      <Image src="/img/payment/wechat.png" alt="微信支付" boxSize="24px" />
                      <Text>微信支付</Text>
                    </HStack>
                  </Radio>
                  <Radio value="creditCard">
                    <HStack>
                      <Image src="/img/payment/credit-card.png" alt="信用卡" boxSize="24px" />
                      <Text>信用卡</Text>
                    </HStack>
                  </Radio>
                </Stack>
              </RadioGroup>
            </FormControl>

            {paymentMethod === 'creditCard' && (
              <>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl id="cardNumber" isRequired>
                    <FormLabel>卡号</FormLabel>
                    <Input
                      name="cardNumber"
                      placeholder="1234 5678 9012 3456"
                      value={formData.cardNumber}
                      onChange={handleInputChange}
                    />
                  </FormControl>
                  <FormControl id="cardHolder" isRequired>
                    <FormLabel>持卡人姓名</FormLabel>
                    <Input
                      name="cardHolder"
                      placeholder="张三"
                      value={formData.cardHolder}
                      onChange={handleInputChange}
                    />
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl id="expiryDate" isRequired>
                    <FormLabel>有效期</FormLabel>
                    <Input
                      name="expiryDate"
                      placeholder="MM/YY"
                      value={formData.expiryDate}
                      onChange={handleInputChange}
                    />
                  </FormControl>
                  <FormControl id="cvv" isRequired>
                    <FormLabel>安全码</FormLabel>
                    <Input
                      name="cvv"
                      placeholder="123"
                      value={formData.cvv}
                      onChange={handleInputChange}
                    />
                  </FormControl>
                </SimpleGrid>
              </>
            )}

            <FormControl id="contactPhone">
              <FormLabel>联系电话</FormLabel>
              <Input
                name="contactPhone"
                placeholder="用于接收支付通知"
                value={formData.contactPhone}
                onChange={handleInputChange}
              />
            </FormControl>

            <FormControl id="contactEmail" isRequired>
              <FormLabel>联系邮箱</FormLabel>
              <Input
                name="contactEmail"
                type="email"
                placeholder="用于接收订单确认"
                value={formData.contactEmail}
                onChange={handleInputChange}
              />
            </FormControl>

            <Button
              mt={4}
              colorScheme="blue"
              size="lg"
              type="submit"
              isLoading={isSubmitting}
              loadingText="处理中..."
            >
              确认支付 ¥299.00
            </Button>

            <Text fontSize="xs" color="gray.500" textAlign="center">
              点击"确认支付"，表示您同意我们的
              <Button variant="link" size="xs" colorScheme="blue" mx={1} onClick={() => router.push('/terms')}>
                服务条款
              </Button>
              和
              <Button variant="link" size="xs" colorScheme="blue" mx={1} onClick={() => router.push('/privacy')}>
                隐私政策
              </Button>
            </Text>
          </VStack>
        </Box>

        {/* 会员权益说明 */}
        <Box>
          <VStack align="start" spacing={6}>
            <Heading size="md">会员账户特权</Heading>
            
            <Box bg="green.50" p={4} rounded="md" w="full">
              <Heading size="sm" mb={2} color="green.700">
                立即获得这些高级功能
              </Heading>
              <VStack align="start" spacing={3}>
                <HStack>
                  <Box as="span" fontSize="lg" fontWeight="bold" color="green.500">
                    ✓
                  </Box>
                  <Text>高级数据分析</Text>
                </HStack>
                <HStack>
                  <Box as="span" fontSize="lg" fontWeight="bold" color="green.500">
                    ✓
                  </Box>
                  <Text>实时市场数据</Text>
                </HStack>
                <HStack>
                  <Box as="span" fontSize="lg" fontWeight="bold" color="green.500">
                    ✓
                  </Box>
                  <Text>多设备同步</Text>
                </HStack>
                <HStack>
                  <Box as="span" fontSize="lg" fontWeight="bold" color="green.500">
                    ✓
                  </Box>
                  <Text>优先技术支持</Text>
                </HStack>
              </VStack>
            </Box>

            <Box bg="gray.50" p={4} rounded="md" w="full">
              <Heading size="sm" mb={2}>
                常见问题
              </Heading>
              <VStack align="start" spacing={4}>
                <Box>
                  <Text fontWeight="bold">会员可以随时取消吗？</Text>
                  <Text fontSize="sm">是的，您可以随时取消会员资格，已支付费用将按比例退还。</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold">如何管理我的订阅？</Text>
                  <Text fontSize="sm">登录后，访问"账户设置"页面，选择"会员管理"进行管理。</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold">会员费用如何收取？</Text>
                  <Text fontSize="sm">会员费用每月自动从您的支付方式中扣除，直到您取消订阅。</Text>
                </Box>
              </VStack>
            </Box>

            <Box bg="blue.50" p={4} rounded="md" w="full">
              <Heading size="sm" mb={2} color="blue.700">
                需要帮助？
              </Heading>
              <Text fontSize="sm" mb={3}>
                如果您在支付过程中遇到任何问题，请联系我们的客户支持团队。
              </Text>
              <Button variant="outline" colorScheme="blue" size="sm" onClick={() => router.push('/contact')}>
                联系客服
              </Button>
            </Box>
          </VStack>
        </Box>
      </SimpleGrid>
    </Container>
  );
} 