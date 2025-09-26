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
  Select,
  Checkbox,
  CheckboxGroup,
  Stack,
  Badge,
} from '@chakra-ui/react';
import { useState } from 'react';
import { MdFilterList, MdSearch, MdTune, MdSort } from 'react-icons/md';
import React from 'react';

export default function Screener() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);
  
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  const categories = [
    { value: 'technology', label: '科技' },
    { value: 'finance', label: '金融' },
    { value: 'healthcare', label: '医疗' },
    { value: 'education', label: '教育' },
    { value: 'retail', label: '零售' },
  ];

  const filterOptions = [
    { value: 'trending', label: '热门趋势' },
    { value: 'new', label: '最新发布' },
    { value: 'verified', label: '已验证' },
    { value: 'premium', label: '高级内容' },
  ];

  const sampleData = [
    {
      id: 1,
      title: 'AI技术发展趋势',
      category: 'technology',
      tags: ['AI', '机器学习', '创新'],
      status: 'trending',
      description: '分析当前AI技术的最新发展趋势和未来展望',
    },
    {
      id: 2,
      title: '金融科技解决方案',
      category: 'finance',
      tags: ['金融', '科技', '支付'],
      status: 'verified',
      description: '提供创新的金融科技解决方案和产品',
    },
    {
      id: 3,
      title: '数字健康管理',
      category: 'healthcare',
      tags: ['健康', '数字', '管理'],
      status: 'new',
      description: '数字化健康管理平台和解决方案',
    },
  ];

  const filteredData = sampleData.filter(item => {
    const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !selectedCategory || item.category === selectedCategory;
    const matchesFilters = selectedFilters.length === 0 || 
                          selectedFilters.some(filter => item.status === filter);
    
    return matchesSearch && matchesCategory && matchesFilters;
  });

  return (
    <Box p="20px">
      <Flex direction="column" gap="20px">
        {/* 标题 */}
        <Box>
          <Heading size="lg" color={textColor} mb="8px">
            智能筛选器
          </Heading>
          <Text color="gray.500">
            使用高级筛选功能快速找到您需要的内容
          </Text>
        </Box>

        {/* 搜索和筛选 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              筛选条件
            </Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing="20px">
              {/* 搜索框 */}
              <InputGroup>
                <InputLeftElement>
                  <Icon as={MdSearch} color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="搜索内容..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </InputGroup>

              {/* 分类选择 */}
              <HStack spacing="20px" w="100%">
                <Box flex="1">
                  <Text mb="8px" color={textColor} fontWeight="medium">
                    分类
                  </Text>
                  <Select
                    placeholder="选择分类"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                  >
                    {categories.map((category) => (
                      <option key={category.value} value={category.value}>
                        {category.label}
                      </option>
                    ))}
                  </Select>
                </Box>
              </HStack>

              {/* 筛选选项 */}
              <Box w="100%">
                <Text mb="8px" color={textColor} fontWeight="medium">
                  筛选选项
                </Text>
                <CheckboxGroup value={selectedFilters} onChange={(values) => setSelectedFilters(values as string[])}>
                  <Stack spacing="12px">
                    {filterOptions.map((option) => (
                      <Checkbox
                        key={option.value}
                        value={option.value}
                        checked={selectedFilters.includes(option.value)}
                        defaultChecked={selectedFilters.includes(option.value)}
                        onChange={(e) => {
                          const val = option.value;
                          setSelectedFilters((prev) => e.target.checked ? Array.from(new Set([...(prev || []), val])) : (prev || []).filter((v) => v !== val));
                        }}
                        onBlur={() => {}}
                      >
                        {option.label}
                      </Checkbox>
                    ))}
                  </Stack>
                </CheckboxGroup>
              </Box>
            </VStack>
          </CardBody>
        </Card>

        {/* 结果列表 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <HStack justify="space-between">
              <Heading size="md" color={textColor}>
                筛选结果 ({filteredData.length})
              </Heading>
              <Button leftIcon={<MdSort />} size="sm" variant="outline">
                排序
              </Button>
            </HStack>
          </CardHeader>
          <CardBody>
            <VStack spacing="16px" align="stretch">
              {filteredData.map((item) => (
                <Card key={item.id} variant="outline" p="16px">
                  <VStack align="start" spacing="12px">
                    <HStack justify="space-between" w="100%">
                      <Heading size="sm" color={textColor}>
                        {item.title}
                      </Heading>
                      <Badge
                        colorScheme={
                          item.status === 'trending' ? 'red' :
                          item.status === 'verified' ? 'green' :
                          item.status === 'new' ? 'blue' : 'gray'
                        }
                        size="sm"
                      >
                        {item.status === 'trending' ? '热门' :
                         item.status === 'verified' ? '已验证' :
                         item.status === 'new' ? '新' : item.status}
                      </Badge>
                    </HStack>
                    <Text color="gray.500" fontSize="sm">
                      {item.description}
                    </Text>
                    <HStack spacing="8px">
                      {item.tags.map((tag) => (
                        <Badge key={tag} variant="subtle" colorScheme="blue" size="sm">
                          {tag}
                        </Badge>
                      ))}
                    </HStack>
                  </VStack>
                </Card>
              ))}
            </VStack>
          </CardBody>
        </Card>
      </Flex>
    </Box>
  );
} 