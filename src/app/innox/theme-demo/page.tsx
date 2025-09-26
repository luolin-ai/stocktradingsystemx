'use client';
import React, { useContext } from 'react';
import {
  Box,
  Flex,
  Text,
  Button,
  VStack,
  HStack,
  SimpleGrid,
  Card,
  CardBody,
  CardHeader,
  Heading,
  useColorModeValue,
  Badge,
  Progress,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
} from '@chakra-ui/react';
import { INNOXThemeContext } from 'contexts/INNOXThemeContext';
import { MdTrendingUp, MdTrendingDown, MdAccountBalance, MdAnalytics } from 'react-icons/md';

export default function ThemeDemoPage() {
  const context = useContext(INNOXThemeContext);
  const { activeColorTheme, sidebarCollapsed, contrast } = context;

  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');
  const brandColor = useColorModeValue('brand.500', 'brand.400');

  return (
    <Box p="20px" bg={useColorModeValue('gray.50', 'navy.900')} minH="100vh">
      <VStack spacing="20px" align="stretch">
        {/* 主题信息卡片 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              INNOX 主题配置演示
            </Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing="15px" align="stretch">
              <HStack justify="space-between">
                <Text color={textColor}>当前颜色主题:</Text>
                <Badge colorScheme="brand" variant="solid">
                  {activeColorTheme}
                </Badge>
              </HStack>
              <HStack justify="space-between">
                <Text color={textColor}>侧边栏状态:</Text>
                <Badge colorScheme={sidebarCollapsed ? "orange" : "green"} variant="solid">
                  {sidebarCollapsed ? "收起" : "展开"}
                </Badge>
              </HStack>
              <HStack justify="space-between">
                <Text color={textColor}>对比度模式:</Text>
                <Badge colorScheme={contrast ? "purple" : "blue"} variant="solid">
                  {contrast ? "高对比" : "默认"}
                </Badge>
              </HStack>
            </VStack>
          </CardBody>
        </Card>

        {/* 数据统计卡片 */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing="20px">
          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <Stat>
                <StatLabel color={textColor}>总收入</StatLabel>
                <StatNumber color={brandColor}>¥45,231</StatNumber>
                <StatHelpText>
                  <StatArrow type="increase" />
                  23.36%
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <Stat>
                <StatLabel color={textColor}>订阅数</StatLabel>
                <StatNumber color={brandColor}>2,300</StatNumber>
                <StatHelpText>
                  <StatArrow type="increase" />
                  12.05%
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <Stat>
                <StatLabel color={textColor}>销售额</StatLabel>
                <StatNumber color={brandColor}>¥12,628</StatNumber>
                <StatHelpText>
                  <StatArrow type="decrease" />
                  9.12%
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <Stat>
                <StatLabel color={textColor}>活跃用户</StatLabel>
                <StatNumber color={brandColor}>573</StatNumber>
                <StatHelpText>
                  <StatArrow type="increase" />
                  7.23%
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* 进度条演示 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              系统性能指标
            </Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing="15px" align="stretch">
              <Box>
                <Flex justify="space-between" mb="5px">
                  <Text fontSize="sm" color={textColor}>CPU 使用率</Text>
                  <Text fontSize="sm" color={textColor}>75%</Text>
                </Flex>
                <Progress value={75} colorScheme="brand" borderRadius="full" />
              </Box>
              <Box>
                <Flex justify="space-between" mb="5px">
                  <Text fontSize="sm" color={textColor}>内存使用率</Text>
                  <Text fontSize="sm" color={textColor}>60%</Text>
                </Flex>
                <Progress value={60} colorScheme="green" borderRadius="full" />
              </Box>
              <Box>
                <Flex justify="space-between" mb="5px">
                  <Text fontSize="sm" color={textColor}>存储使用率</Text>
                  <Text fontSize="sm" color={textColor}>45%</Text>
                </Flex>
                <Progress value={45} colorScheme="blue" borderRadius="full" />
              </Box>
            </VStack>
          </CardBody>
        </Card>

        {/* 按钮演示 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              按钮样式演示
            </Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing="15px" align="stretch">
              <HStack spacing="10px" wrap="wrap">
                <Button variant="brand" size="sm">品牌按钮</Button>
                <Button variant="outline" size="sm">轮廓按钮</Button>
                <Button variant="ghost" size="sm">幽灵按钮</Button>
                <Button variant="solid" colorScheme="green" size="sm">成功按钮</Button>
                <Button variant="solid" colorScheme="red" size="sm">危险按钮</Button>
              </HStack>
              <HStack spacing="10px" wrap="wrap">
                <Button variant="brand" size="md">品牌按钮</Button>
                <Button variant="outline" size="md">轮廓按钮</Button>
                <Button variant="ghost" size="md">幽灵按钮</Button>
                <Button variant="solid" colorScheme="green" size="md">成功按钮</Button>
                <Button variant="solid" colorScheme="red" size="md">危险按钮</Button>
              </HStack>
              <HStack spacing="10px" wrap="wrap">
                <Button variant="brand" size="lg">品牌按钮</Button>
                <Button variant="outline" size="lg">轮廓按钮</Button>
                <Button variant="ghost" size="lg">幽灵按钮</Button>
                <Button variant="solid" colorScheme="green" size="lg">成功按钮</Button>
                <Button variant="solid" colorScheme="red" size="lg">危险按钮</Button>
              </HStack>
            </VStack>
          </CardBody>
        </Card>
      </VStack>
    </Box>
  );
} 