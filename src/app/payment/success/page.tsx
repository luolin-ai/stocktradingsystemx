'use client';

import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  Icon,
  useColorModeValue,
  Flex,
  Divider,
  Badge,
} from '@chakra-ui/react';
import { MdCheckCircle, MdArrowForward, MdDashboard, MdPerson, MdSettings } from 'react-icons/md';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthContext } from '../../../contexts/AuthContext';
import { INNOX_SETTINGS_PATH } from 'utils/paths';

export default function PaymentSuccessPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated } = useAuthContext();
  const [membershipType, setMembershipType] = useState<string>('');
  
  // 颜色模式
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const textColor = useColorModeValue('gray.600', 'gray.400');
  const headingColor = useColorModeValue('gray.800', 'white');
  const successBgColor = useColorModeValue('green.50', 'green.900');
  const successTextColor = useColorModeValue('green.700', 'green.200');

  // 获取会员类型参数
  useEffect(() => {
    const type = searchParams.get('type');
    if (type) {
      setMembershipType(type);
    } else if (user?.membershipType) {
      setMembershipType(user.membershipType);
    }
  }, [searchParams, user]);

  // 如果用户未登录，重定向到登录页面
  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/sign-in/default');
    }
  }, [isAuthenticated, router]);

  // 获取会员类型显示文本
  const getMembershipTypeText = () => {
    switch (membershipType) {
      case 'member':
        return '会员账户';
      case 'subscription':
        return '订阅账户';
      default:
        return '高级账户';
    }
  };

  // 获取会员到期日期
  const getExpiryDateText = () => {
    if (!user?.membershipExpiry) return '未知';
    
    const expiryDate = new Date(user.membershipExpiry);
    return expiryDate.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // 获取会员价格
  const getMembershipPrice = () => {
    switch (membershipType) {
      case 'member':
        return '¥299.00';
      case 'subscription':
        return '¥2988.00';
      default:
        return '未知';
    }
  };

  return (
    <Container maxW="container.md" py={12}>
      <VStack spacing={8} align="center">
        <Box
          bg={successBgColor}
          p={8}
          rounded="full"
          boxSize="120px"
          display="flex"
          alignItems="center"
          justifyContent="center"
        >
          <Icon as={MdCheckCircle} boxSize="80px" color={successTextColor} />
        </Box>

        <Heading as="h1" size="xl" color={headingColor} textAlign="center">
          支付成功！
        </Heading>
        
        <Text fontSize="lg" color={textColor} textAlign="center">
          您已成功升级为{getMembershipTypeText()}，现在可以享受更多高级功能了。
        </Text>

        <Box
          bg={bgColor}
          p={6}
          rounded="lg"
          shadow="base"
          borderWidth="1px"
          borderColor={borderColor}
          w="100%"
        >
          <VStack spacing={4} align="stretch">
            <Heading size="md" mb={2}>
              订单详情
            </Heading>
            
            <Divider />
            
            <HStack justify="space-between">
              <Text>会员类型</Text>
              <Badge colorScheme="green" fontSize="md" px={2} py={1}>
                {getMembershipTypeText()}
              </Badge>
            </HStack>
            
            <HStack justify="space-between">
              <Text>会员状态</Text>
              <Badge colorScheme="blue" fontSize="md" px={2} py={1}>
                已激活
              </Badge>
            </HStack>
            
            <HStack justify="space-between">
              <Text>有效期至</Text>
              <Text fontWeight="bold">{getExpiryDateText()}</Text>
            </HStack>
            
            <HStack justify="space-between">
              <Text>支付金额</Text>
              <Text fontWeight="bold">{getMembershipPrice()}</Text>
            </HStack>
            
            <HStack justify="space-between">
              <Text>订单编号</Text>
              <Text fontSize="sm" color="gray.500">
                {`ORDER-${Date.now().toString().substring(0, 10)}`}
              </Text>
            </HStack>
            
            <HStack justify="space-between">
              <Text>支付时间</Text>
              <Text fontSize="sm" color="gray.500">
                {new Date().toLocaleString('zh-CN')}
              </Text>
            </HStack>
          </VStack>
        </Box>

        <Text fontSize="md" color={successTextColor} fontWeight="bold">
          感谢您的支持！您的会员权益已即时生效
        </Text>

        <Flex gap={4} flexWrap="wrap" justify="center">
          <Button
            leftIcon={<MdDashboard />}
            colorScheme="blue"
            size="lg"
            onClick={() => router.push('/innox/dashboard')}
          >
            前往仪表盘
          </Button>
          
          <Button
            leftIcon={<MdSettings />}
            variant="outline"
            size="lg"
            onClick={() => router.push(INNOX_SETTINGS_PATH)}
          >
            会员管理
          </Button>
        </Flex>

        <Box
          bg="blue.50"
          p={4}
          rounded="md"
          borderWidth="1px"
          borderColor="blue.200"
          w="100%"
        >
          <VStack spacing={3} align="start">
            <Heading size="sm" color="blue.700">
              接下来您可以：
            </Heading>
            
            <HStack>
              <Icon as={MdArrowForward} color="blue.500" />
              <Text>探索新解锁的高级功能</Text>
            </HStack>
            
            <HStack>
              <Icon as={MdArrowForward} color="blue.500" />
              <Text>查看实时市场数据</Text>
            </HStack>
            
            <HStack>
              <Icon as={MdArrowForward} color="blue.500" />
              <Text>使用高级数据分析工具</Text>
            </HStack>
            
            <Button
              variant="link"
              colorScheme="blue"
              rightIcon={<MdArrowForward />}
              onClick={() => router.push('/innox/features')}
            >
              查看所有会员特权
            </Button>
          </VStack>
        </Box>
      </VStack>
    </Container>
  );
} 