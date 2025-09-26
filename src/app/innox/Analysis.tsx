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
} from '@chakra-ui/react';
import { MdAnalytics, MdTrendingUp, MdTrendingDown, MdBarChart } from 'react-icons/md';
import { useTranslation } from 'react-i18next';

export default function Analysis() {
  const { t } = useTranslation('innox');
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  const analysisData = [
    {
      title: t('analysis.tools.userBehavior.title'),
      description: t('analysis.tools.userBehavior.description'),
      icon: MdAnalytics,
      color: 'blue.500',
    },
    {
      title: t('analysis.tools.performanceTrends.title'),
      description: t('analysis.tools.performanceTrends.description'),
      icon: MdTrendingUp,
      color: 'green.500',
    },
    {
      title: t('analysis.tools.dataInsights.title'),
      description: t('analysis.tools.dataInsights.description'),
      icon: MdBarChart,
      color: 'purple.500',
    },
    {
      title: t('analysis.tools.anomalyDetection.title'),
      description: t('analysis.tools.anomalyDetection.description'),
      icon: MdTrendingDown,
      color: 'orange.500',
    },
  ];

  return (
    <Box p="20px">
      <Flex direction="column" gap="20px">
        {/* 標題 */}
        <Box>
          <Heading size="lg" color={textColor} mb="8px">
            {t('analysis.title')}
          </Heading>
          <Text color="gray.500">
            {t('analysis.subtitle')}
          </Text>
        </Box>

        {/* 分析工具 */}
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="20px">
          {analysisData.map((item, index) => (
            <Card key={index} bg={bgColor} border="1px" borderColor={borderColor}>
              <CardBody>
                <HStack spacing="16px">
                  <Icon as={item.icon} boxSize="40px" color={item.color} />
                  <VStack align="start" spacing="8px" flex="1">
                    <Heading size="md" color={textColor}>
                      {item.title}
                    </Heading>
                    <Text color="gray.500" fontSize="sm">
                      {item.description}
                    </Text>
                    <Button size="sm" colorScheme="brand" variant="outline">
                      {t('analysis.startAnalysisButton')}
                    </Button>
                  </VStack>
                </HStack>
              </CardBody>
            </Card>
          ))}
        </SimpleGrid>

        {/* 快速分析 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              {t('analysis.quickAnalysis.title')}
            </Heading>
          </CardHeader>
          <CardBody>
            <Text color="gray.500">
              {t('analysis.quickAnalysis.description')}
            </Text>
          </CardBody>
        </Card>
      </Flex>
    </Box>
  );
} 