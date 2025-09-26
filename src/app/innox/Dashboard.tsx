'use client';

import {
  Box,
  Flex,
  Text,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
  useColorModeValue,
  Card,
  CardBody,
  CardHeader,
  Heading,
  Icon,
  HStack,
} from '@chakra-ui/react';
import { MdTrendingUp, MdTrendingDown, MdPeople, MdAnalytics } from 'react-icons/md';
import { useTranslation } from 'react-i18next';

export default function INNOXDashboard() {
  const { t } = useTranslation('innox');
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  const stats = [
    {
      label: t('dashboard.stats.totalUsers'),
      number: '1,234',
      change: '+12%',
      trend: 'up',
      icon: MdPeople,
      color: 'green.500',
    },
    {
      label: t('dashboard.stats.activeSessions'),
      number: '567',
      change: '+8%',
      trend: 'up',
      icon: MdAnalytics,
      color: 'blue.500',
    },
    {
      label: t('dashboard.stats.responseTime'),
      number: '2.3s',
      change: '-5%',
      trend: 'down',
      icon: MdTrendingDown,
      color: 'orange.500',
    },
    {
      label: t('dashboard.stats.accuracy'),
      number: '94.2%',
      change: '+2%',
      trend: 'up',
      icon: MdTrendingUp,
      color: 'purple.500',
    },
  ];

  return (
    <Box p="20px">
      <Flex direction="column" gap="20px">
        {/* 標題 */}
        <Box>
          <Heading size="lg" color={textColor} mb="8px">
            {t('dashboard.welcome')}
          </Heading>
          <Text color="gray.500">
            {t('dashboard.subtitle')}
          </Text>
        </Box>

        {/* 統計卡片 */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing="20px">
          {stats.map((stat, index) => (
            <Card key={index} bg={bgColor} border="1px" borderColor={borderColor}>
              <CardBody>
                <Flex justify="space-between" align="center">
                  <Box>
                    <StatLabel color="gray.500" fontSize="sm">
                      {stat.label}
                    </StatLabel>
                    <StatNumber fontSize="2xl" fontWeight="bold" color={textColor}>
                      {stat.number}
                    </StatNumber>
                    <HStack spacing={1}>
                      <StatArrow type={stat.trend === 'up' ? 'increase' : 'decrease'} />
                      <StatHelpText color={stat.trend === 'up' ? 'green.500' : 'red.500'}>
                        {stat.change}
                      </StatHelpText>
                    </HStack>
                  </Box>
                  <Icon as={stat.icon} boxSize="40px" color={stat.color} />
                </Flex>
              </CardBody>
            </Card>
          ))}
        </SimpleGrid>

        {/* 快速操作 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              {t('dashboard.quickActions.title')}
            </Heading>
          </CardHeader>
          <CardBody>
            <Text color="gray.500">
              {t('dashboard.quickActions.description')}
            </Text>
          </CardBody>
        </Card>
      </Flex>
    </Box>
  );
} 