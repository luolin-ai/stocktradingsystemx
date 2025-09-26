'use client';

import {
  Box,
  Flex,
  Text,
  VStack,
  HStack,
  Card,
  CardBody,
  CardHeader,
  Heading,
  useColorModeValue,
  Button,
  Icon,
  SimpleGrid,
  Select,
} from '@chakra-ui/react';
import { useState } from 'react';
import { MdBarChart, MdShowChart, MdPieChart, MdBubbleChart } from 'react-icons/md';
import dynamic from 'next/dynamic';

// 动态导入图表组件
const LineChart = dynamic(() => import('../../components/charts/LineChart'), { ssr: false });
const BarChart = dynamic(() => import('../../components/charts/BarChart'), { ssr: false });
const PieChart = dynamic(() => import('../../components/charts/PieChart'), { ssr: false });

export default function Charting() {
  const [selectedChart, setSelectedChart] = useState('line');
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  const chartTypes = [
    {
      id: 'line',
      title: '折线图',
      description: '显示数据趋势和变化',
      icon: MdShowChart,
      color: 'blue.500',
    },
    {
      id: 'bar',
      title: '柱状图',
      description: '比较不同类别的数据',
      icon: MdBarChart,
      color: 'green.500',
    },
    {
      id: 'pie',
      title: '饼图',
      description: '显示数据占比和分布',
      icon: MdPieChart,
      color: 'purple.500',
    },
    {
      id: 'bubble',
      title: '气泡图',
      description: '多维度数据可视化',
      icon: MdBubbleChart,
      color: 'orange.500',
    },
  ];

  // 示例图表数据
  const lineChartData = [
    {
      name: '销售额',
      data: [30, 40, 35, 50, 49, 60, 70, 91, 125],
    },
  ];

  const lineChartOptions = {
    chart: {
      toolbar: {
        show: false,
      },
    },
    tooltip: {
      style: {
        fontSize: '12px',
      },
      y: {
        formatter: function (val: any) {
          return val + ' 万元';
        },
      },
    },
    xaxis: {
      categories: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月'],
      show: false,
      labels: {
        show: true,
        style: {
          colors: '#A3AED0',
          fontSize: '12px',
          fontWeight: '500',
        },
      },
      axisBorder: {
        show: false,
      },
      axisTick: {
        show: false,
      },
    },
    yaxis: {
      show: true,
      color: '#A3AED0',
      labels: {
        show: true,
        style: {
          colors: '#A3AED0',
          fontSize: '12px',
          fontWeight: '500',
        },
      },
    },
    grid: {
      strokeDashArray: 5,
      yaxis: {
        lines: {
          show: true,
        },
      },
      xaxis: {
        lines: {
          show: false,
        },
      },
    },
    fill: {
      type: 'gradient',
      gradient: {
        type: 'vertical',
        shadeIntensity: 1,
        opacityFrom: 0.7,
        opacityTo: 0.9,
        colorStops: [
          [
            {
              offset: 0,
              color: '#4318FF',
              opacity: 1,
            },
            {
              offset: 100,
              color: 'rgba(67, 24, 255, 1)',
              opacity: 0.8,
            },
          ],
        ],
      },
    },
    dataLabels: {
      enabled: false,
    },
    plotOptions: {
      bar: {
        borderRadius: 10,
        columnWidth: '40px',
      },
    },
  };

  const renderChart = () => {
    switch (selectedChart) {
      case 'line':
        return <LineChart chartData={lineChartData} chartOptions={lineChartOptions} />;
      case 'bar':
        return <BarChart chartData={lineChartData} chartOptions={lineChartOptions} />;
      case 'pie':
        return <PieChart chartData={lineChartData} chartOptions={lineChartOptions} />;
      default:
        return <LineChart chartData={lineChartData} chartOptions={lineChartOptions} />;
    }
  };

  return (
    <Box p="20px">
      <Flex direction="column" gap="20px">
        {/* 标题 */}
        <Box>
          <Heading size="lg" color={textColor} mb="8px">
            数据图表
          </Heading>
          <Text color="gray.500">
            创建和自定义各种类型的图表来可视化您的数据
          </Text>
        </Box>

        {/* 图表类型选择 */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing="20px">
          {chartTypes.map((type) => (
            <Card
              key={type.id}
              bg={bgColor}
              border="1px"
              borderColor={selectedChart === type.id ? 'brand.500' : borderColor}
              cursor="pointer"
              onClick={() => setSelectedChart(type.id)}
              _hover={{ borderColor: 'brand.500' }}
            >
              <CardBody>
                <HStack spacing="16px">
                  <Icon as={type.icon} boxSize="32px" color={type.color} />
                  <VStack align="start" spacing="4px" flex="1">
                    <Text fontWeight="bold" color={textColor}>
                      {type.title}
                    </Text>
                    <Text color="gray.500" fontSize="sm">
                      {type.description}
                    </Text>
                  </VStack>
                </HStack>
              </CardBody>
            </Card>
          ))}
        </SimpleGrid>

        {/* 图表显示区域 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              {chartTypes.find(t => t.id === selectedChart)?.title}
            </Heading>
          </CardHeader>
          <CardBody>
            <Box h="400px">
              {renderChart()}
            </Box>
          </CardBody>
        </Card>
      </Flex>
    </Box>
  );
} 