'use client';

import React, { useState } from 'react';
import {
  Box,
  VStack,
  HStack,
  Text,
  Button,
  Heading,
  Icon,
  useColorModeValue,
  Card,
  CardBody,
  CardHeader,
  Badge,
  Spinner,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
} from '@chakra-ui/react';
import { MdAnalytics, MdShowChart } from 'react-icons/md';

const TestStockDataPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  
  // 颜色模式
  const brandColor = useColorModeValue('brand.500', 'brand.400');
  const cardBg = useColorModeValue('white', 'navy.800');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  // 测试数据加载
  const testDataLoading = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/innox/screener/test-data?ticker=AAPL&limit=5');
      if (response.ok) {
        const result = await response.json();
        setData(result.data);
      } else {
        throw new Error('API请求失败');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box p={6} maxW="1200px" mx="auto">
      {/* 页面标题 */}
      <VStack spacing={4} align="stretch" mb={8}>
        <HStack>
          <Icon as={MdAnalytics} color={brandColor} boxSize={8} />
          <VStack align="start" spacing={1}>
            <Heading size="lg" color={brandColor}>
              股票数据测试页面
            </Heading>
            <Text fontSize="md" color="gray.600">
              测试后端股票数据加载和技术指标计算
            </Text>
          </VStack>
        </HStack>
      </VStack>

      {/* 测试按钮 */}
      <Card shadow="sm" border="1px" borderColor={borderColor} mb={6}>
        <CardBody>
          <VStack spacing={4}>
            <Text fontSize="lg" fontWeight="semibold">
              点击下方按钮测试股票数据加载
            </Text>
            <Button
              leftIcon={<MdShowChart />}
              colorScheme="brand"
              size="lg"
              onClick={testDataLoading}
              isLoading={loading}
              loadingText="加载中..."
            >
              测试股票数据加载
            </Button>
          </VStack>
        </CardBody>
      </Card>

      {/* 错误显示 */}
      {error && (
        <Alert status="error" borderRadius="md" mb={6}>
          <AlertIcon />
          <Box>
            <AlertTitle>加载失败</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Box>
        </Alert>
      )}

      {/* 数据展示 */}
      {data && (
        <VStack spacing={6} align="stretch">
          {/* 概览统计 */}
          <Card shadow="sm" border="1px" borderColor={borderColor}>
            <CardHeader>
              <Heading size="md">数据概览</Heading>
            </CardHeader>
            <CardBody>
              <VStack spacing={4}>
                <HStack spacing={8} justify="center">
                  <Box textAlign="center">
                    <Text fontSize="sm" color="gray.600">可用股票数量</Text>
                    <Text fontSize="2xl" fontWeight="bold" color={brandColor}>
                      {data.availableStocks}
                    </Text>
                  </Box>
                  <Box textAlign="center">
                    <Text fontSize="sm" color="gray.600">已处理股票</Text>
                    <Text fontSize="2xl" fontWeight="bold">
                      {data.sampleStocks}
                    </Text>
                  </Box>
                  <Box textAlign="center">
                    <Text fontSize="sm" color="gray.600">测试股票</Text>
                    <Text fontSize="2xl" fontWeight="bold">
                      {data.ticker}
                    </Text>
                  </Box>
                </HStack>
                
                {data.stockMetrics && (
                  <Box p={4} bg="gray.50" borderRadius="md" w="100%">
                    <Text fontSize="lg" fontWeight="semibold" mb={3}>
                      {data.ticker} 技术指标
                    </Text>
                    <HStack spacing={6} justify="center" flexWrap="wrap">
                      <Box textAlign="center">
                        <Text fontSize="sm" color="gray.600">价格</Text>
                        <Text fontSize="xl" fontWeight="bold" color={brandColor}>
                          ${data.stockMetrics.price?.toFixed(2) || 'N/A'}
                        </Text>
                      </Box>
                      <Box textAlign="center">
                        <Text fontSize="sm" color="gray.600">RSI</Text>
                        <Text fontSize="xl" fontWeight="bold">
                          {data.stockMetrics.rsi?.toFixed(2) || 'N/A'}
                        </Text>
                      </Box>
                      <Box textAlign="center">
                        <Text fontSize="sm" color="gray.600">波动率</Text>
                        <Text fontSize="xl" fontWeight="bold">
                          {(data.stockMetrics.volatility * 100)?.toFixed(2) || 'N/A'}%
                        </Text>
                      </Box>
                      <Box textAlign="center">
                        <Text fontSize="sm" color="gray.600">夏普比率</Text>
                        <Text fontSize="xl" fontWeight="bold">
                          {data.stockMetrics.sharpeRatio?.toFixed(2) || 'N/A'}
                        </Text>
                      </Box>
                    </HStack>
                  </Box>
                )}
              </VStack>
            </CardBody>
          </Card>

          {/* 样本股票列表 */}
          {data.sampleMetrics && data.sampleMetrics.length > 0 && (
            <Card shadow="sm" border="1px" borderColor={borderColor}>
              <CardHeader>
                <Heading size="md">样本股票指标</Heading>
              </CardHeader>
              <CardBody>
                <VStack spacing={3} align="stretch">
                  {data.sampleMetrics.map((stock: any, index: number) => (
                    <Box
                      key={index}
                      p={3}
                      bg="gray.50"
                      borderRadius="md"
                      border="1px"
                      borderColor="gray.200"
                    >
                      <HStack justify="space-between">
                        <Text fontWeight="semibold">{stock.ticker}</Text>
                        <HStack spacing={4}>
                          <Text fontSize="sm">价格: ${stock.price?.toFixed(2) || 'N/A'}</Text>
                          <Text fontSize="sm">RSI: {stock.rsi?.toFixed(2) || 'N/A'}</Text>
                          <Text fontSize="sm">波动率: {(stock.volatility * 100)?.toFixed(2) || 'N/A'}%</Text>
                        </HStack>
                      </HStack>
                    </Box>
                  ))}
                </VStack>
              </CardBody>
            </Card>
          )}
        </VStack>
      )}

      {/* 说明信息 */}
      <Card shadow="sm" border="1px" borderColor={borderColor} mt={6}>
        <CardHeader>
          <Heading size="md">功能说明</Heading>
        </CardHeader>
        <CardBody>
          <VStack spacing={3} align="stretch">
            <Text fontSize="sm">
              <strong>数据源：</strong>本页面从 <code>backend/us_stock_history</code> 目录读取真实的CSV股票数据文件
            </Text>
            <Text fontSize="sm">
              <strong>技术指标：</strong>自动计算RSI、MACD、布林带、移动平均线、波动率、夏普比率等指标
            </Text>
            <Text fontSize="sm">
              <strong>实时计算：</strong>基于历史价格数据实时计算各项技术指标，无需外部API
            </Text>
            <Text fontSize="sm">
              <strong>选股基础：</strong>这些数据将用于AI选股系统的筛选条件和报告生成
            </Text>
          </VStack>
        </CardBody>
      </Card>
    </Box>
  );
};

export default TestStockDataPage; 