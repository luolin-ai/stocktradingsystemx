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
  Input,
  InputGroup,
  InputLeftElement,
  Badge,
  Avatar,
  Progress,
  IconButton,
} from '@chakra-ui/react';
import { useState } from 'react';
import { MdFolder, MdSearch, MdDownload, MdStar, MdBookmark, MdShare } from 'react-icons/md';
import { useTranslation } from 'react-i18next';

export default function Resources() {
  const { t } = useTranslation('innox');
  const [searchTerm, setSearchTerm] = useState('');
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  const resources = [
    {
      id: 1,
      title: t('resources.sampleData.titles.userGuide'),
      description: t('resources.sampleData.descriptions.userGuide'),
      type: 'document',
      size: '2.5 MB',
      downloads: 1234,
      rating: 4.8,
      tags: [
        t('resources.sampleData.tags.guide'), 
        t('resources.sampleData.tags.document'), 
        t('resources.sampleData.tags.introduction')
      ],
      author: 'INNOX团队',
      date: '2024-01-15',
    },
    {
      id: 2,
      title: t('resources.sampleData.titles.dataTemplate'),
      description: t('resources.sampleData.descriptions.dataTemplate'),
      type: 'template',
      size: '1.2 MB',
      downloads: 856,
      rating: 4.6,
      tags: [
        t('resources.sampleData.tags.template'), 
        t('resources.sampleData.tags.analysis'), 
        t('resources.sampleData.tags.data')
      ],
      author: '数据分析师',
      date: '2024-01-10',
    },
    {
      id: 3,
      title: t('resources.sampleData.titles.apiDocs'),
      description: t('resources.sampleData.descriptions.apiDocs'),
      type: 'api',
      size: '3.1 MB',
      downloads: 567,
      rating: 4.9,
      tags: [
        t('resources.sampleData.tags.api'), 
        t('resources.sampleData.tags.development'), 
        t('resources.sampleData.tags.integration')
      ],
      author: '开发团队',
      date: '2024-01-08',
    },
    {
      id: 4,
      title: t('resources.sampleData.titles.videoTutorials'),
      description: t('resources.sampleData.descriptions.videoTutorials'),
      type: 'video',
      size: '45.2 MB',
      downloads: 234,
      rating: 4.7,
      tags: [
        t('resources.sampleData.tags.video'), 
        t('resources.sampleData.tags.tutorial'), 
        t('resources.sampleData.tags.demonstration')
      ],
      author: '培训团队',
      date: '2024-01-05',
    },
  ];

  const filteredResources = resources.filter(resource =>
    resource.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    resource.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    resource.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'document': return 'blue';
      case 'template': return 'green';
      case 'api': return 'purple';
      case 'video': return 'orange';
      default: return 'gray';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'document': return '📄';
      case 'template': return '📋';
      case 'api': return '🔌';
      case 'video': return '🎥';
      default: return '📁';
    }
  };

  const getTypeLabel = (type: string) => {
    return t(`resources.resourceTypes.${type}`);
  };

  return (
    <Box p="20px">
      <Flex direction="column" gap="20px">
        {/* 标题 */}
        <Box>
          <Heading size="lg" color={textColor} mb="8px">
            {t('resources.title')}
          </Heading>
          <Text color="gray.500">
            {t('resources.subtitle')}
          </Text>
        </Box>

        {/* 搜索 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardBody>
            <InputGroup>
              <InputLeftElement>
                <Icon as={MdSearch} color="gray.400" />
              </InputLeftElement>
              <Input
                placeholder={t('resources.search')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>
          </CardBody>
        </Card>

        {/* 资源列表 */}
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="20px">
          {filteredResources.map((resource) => (
            <Card key={resource.id} bg={bgColor} border="1px" borderColor={borderColor}>
              <CardBody>
                <VStack align="start" spacing="16px">
                  {/* 头部信息 */}
                  <HStack justify="space-between" w="100%">
                    <HStack spacing="12px">
                      <Text fontSize="2xl">{getTypeIcon(resource.type)}</Text>
                      <VStack align="start" spacing="4px">
                        <Heading size="sm" color={textColor}>
                          {resource.title}
                        </Heading>
                        <Badge colorScheme={getTypeColor(resource.type)} size="sm">
                          {getTypeLabel(resource.type)}
                        </Badge>
                      </VStack>
                    </HStack>
                    <HStack spacing="8px">
                      <IconButton
                        aria-label={t('resources.actions.bookmark')}
                        icon={<MdBookmark />}
                        size="sm"
                        variant="ghost"
                      />
                      <IconButton
                        aria-label={t('resources.actions.share')}
                        icon={<MdShare />}
                        size="sm"
                        variant="ghost"
                      />
                    </HStack>
                  </HStack>

                  {/* 描述 */}
                  <Text color="gray.500" fontSize="sm">
                    {resource.description}
                  </Text>

                  {/* 标签 */}
                  <HStack spacing="8px" flexWrap="wrap">
                    {resource.tags.map((tag) => (
                      <Badge key={tag} variant="subtle" colorScheme="blue" size="sm">
                        {tag}
                      </Badge>
                    ))}
                  </HStack>

                  {/* 统计信息 */}
                  <VStack align="start" spacing="8px" w="100%">
                    <HStack justify="space-between" w="100%">
                      <Text fontSize="sm" color="gray.500">
                        {t('resources.resourceInfo.downloads')}: {resource.downloads}
                      </Text>
                      <HStack spacing="4px">
                        <Icon as={MdStar} color="yellow.400" boxSize="16px" />
                        <Text fontSize="sm" color="gray.500">
                          {resource.rating}
                        </Text>
                      </HStack>
                    </HStack>
                    <HStack justify="space-between" w="100%">
                      <Text fontSize="sm" color="gray.500">
                        {t('resources.resourceInfo.size')}: {resource.size}
                      </Text>
                      <Text fontSize="sm" color="gray.500">
                        {resource.date}
                      </Text>
                    </HStack>
                  </VStack>

                  {/* 作者信息 */}
                  <HStack justify="space-between" w="100%">
                    <HStack spacing="8px">
                      <Avatar size="sm" name={resource.author} />
                      <Text fontSize="sm" color="gray.500">
                        {resource.author}
                      </Text>
                    </HStack>
                    <Button
                      leftIcon={<MdDownload />}
                      size="sm"
                      colorScheme="brand"
                      variant="outline"
                    >
                      {t('resources.actions.download')}
                    </Button>
                  </HStack>
                </VStack>
              </CardBody>
            </Card>
          ))}
        </SimpleGrid>

        {/* 统计信息 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              {t('resources.statistics.title')}
            </Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing="16px">
              <HStack justify="space-between" w="100%">
                <Text color="gray.500">{t('resources.statistics.totalResources')}</Text>
                <Text fontWeight="bold" color={textColor}>
                  {resources.length}
                </Text>
              </HStack>
              <HStack justify="space-between" w="100%">
                <Text color="gray.500">{t('resources.statistics.totalDownloads')}</Text>
                <Text fontWeight="bold" color={textColor}>
                  {resources.reduce((sum, resource) => sum + resource.downloads, 0)}
                </Text>
              </HStack>
              <HStack justify="space-between" w="100%">
                <Text color="gray.500">{t('resources.statistics.averageRating')}</Text>
                <Text fontWeight="bold" color={textColor}>
                  {(resources.reduce((sum, resource) => sum + resource.rating, 0) / resources.length).toFixed(1)}
                </Text>
              </HStack>
            </VStack>
          </CardBody>
        </Card>
      </Flex>
    </Box>
  );
} 