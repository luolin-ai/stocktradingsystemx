'use client';
import React from 'react';
import {
  Box,
  VStack,
  Heading,
  Text,
  SimpleGrid,
  Card,
  CardBody,
  CardHeader,
  Icon,
  useColorModeValue,
  HStack,
  Badge,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import {
  MdDashboard,
  MdAnalytics,
  MdBarChart,
  MdFilterList,
  MdFolder,
  MdSmartToy,
  MdSettings,
  MdPeople,
} from 'react-icons/md';

export default function INNOXHomePage() {
  const { t } = useTranslation();
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('gray.800', 'white');
  const borderColor = useColorModeValue('gray.200', 'whiteAlpha.100');

  const features = [
    {
      icon: MdDashboard,
      title: t('navigation.dashboard'),
      description: t('innox.dashboard.description'),
      color: 'blue',
    },
    {
      icon: MdAnalytics,
      title: t('navigation.analysis'),
      description: t('innox.analysis.description'),
      color: 'green',
    },
    {
      icon: MdBarChart,
      title: t('navigation.charting'),
      description: t('innox.charting.description'),
      color: 'purple',
    },
    {
      icon: MdFilterList,
      title: t('navigation.screener'),
      description: t('innox.screener.description'),
      color: 'orange',
    },
    {
      icon: MdFolder,
      title: t('navigation.resources'),
      description: t('innox.resources.description'),
      color: 'teal',
    },
    {
      icon: MdSmartToy,
      title: t('navigation.copilot'),
      description: t('innox.copilot.description'),
      color: 'pink',
    },
  ];

  return (
    <Box>
      {/* 欢迎区域 */}
      <VStack spacing={6} align="stretch" mb={8}>
        <Box>
          <Heading size="lg" color={textColor} mb={2}>
            {t('innox.messages.welcome')}
          </Heading>
          <Text color="gray.600" fontSize="lg">
            {t('innox.description')}
          </Text>
        </Box>
        
        <HStack spacing={4}>
          <Badge colorScheme="brand" variant="solid" px={3} py={1}>
            {t('innox.status.active')}
          </Badge>
          <Badge colorScheme="green" variant="outline" px={3} py={1}>
            {t('innox.status.online')}
          </Badge>
        </HStack>
      </VStack>

      {/* 功能卡片 */}
      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
        {features.map((feature, index) => (
          <Card key={index} bg={bgColor} border="1px" borderColor={borderColor}>
            <CardHeader>
              <HStack spacing={3}>
                <Icon 
                  as={feature.icon} 
                  w={6} 
                  h={6} 
                  color={`${feature.color}.500`}
                />
                <Heading size="md" color={textColor}>
                  {feature.title}
                </Heading>
              </HStack>
            </CardHeader>
            <CardBody pt={0}>
              <Text color="gray.600">
                {feature.description}
              </Text>
            </CardBody>
          </Card>
        ))}
      </SimpleGrid>
    </Box>
  );
} 