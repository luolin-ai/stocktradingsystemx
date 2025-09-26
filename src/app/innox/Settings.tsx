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
  Switch,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Divider,
  Avatar,
  Badge,
} from '@chakra-ui/react';
import { useState } from 'react';
import { MdSettings, MdNotifications, MdSecurity, MdPalette, MdLanguage, MdAccountCircle } from 'react-icons/md';
import { useTranslation } from 'react-i18next';

export default function INNOXSettings() {
  const { t } = useTranslation('innox');
  const [notifications, setNotifications] = useState({
    email: true,
    push: false,
    sms: false,
  });
  const [theme, setTheme] = useState('light');
  const [language, setLanguage] = useState('zh-CN');
  
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  const settingSections = [
    {
      id: 'profile',
      title: t('settings.sections.profile.title'),
      icon: MdAccountCircle,
      description: t('settings.sections.profile.description'),
    },

    {
      id: 'security',
      title: t('settings.sections.security.title'),
      icon: MdSecurity,
      description: t('settings.sections.security.description'),
    },
    {
      id: 'appearance',
      title: t('settings.sections.appearance.title'),
      icon: MdPalette,
      description: t('settings.sections.appearance.description'),
    },
    {
      id: 'language',
      title: t('settings.sections.language.title'),
      icon: MdLanguage,
      description: t('settings.sections.language.description'),
    },
  ];

  return (
    <Box p="20px">
      <Flex direction="column" gap="20px">
        {/* 标题 */}
        <Box>
          <Heading size="lg" color={textColor} mb="8px">
            {t('settings.title')}
          </Heading>
          <Text color="gray.500">
            {t('settings.subtitle')}
          </Text>
        </Box>

        {/* 设置分类 */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing="20px">
          {settingSections.map((section) => (
            <Card key={section.id} bg={bgColor} border="1px" borderColor={borderColor}>
              <CardBody>
                <VStack align="start" spacing="12px">
                  <HStack spacing="12px">
                    <Icon as={section.icon} boxSize="24px" color="brand.500" />
                    <VStack align="start" spacing="4px">
                      <Heading size="sm" color={textColor}>
                        {section.title}
                      </Heading>
                      <Text color="gray.500" fontSize="sm">
                        {section.description}
                      </Text>
                    </VStack>
                  </HStack>
                  <Button size="sm" colorScheme="brand" variant="outline" w="100%">
                    {t(`settings.sections.${section.id}.configure`)}
                  </Button>
                </VStack>
              </CardBody>
            </Card>
          ))}
        </SimpleGrid>

        {/* 外观设置 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              {t('settings.appearance.title')}
            </Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing="16px" align="stretch">
              <FormControl>
                <FormLabel color={textColor}>{t('settings.appearance.themeMode')}</FormLabel>
                <Select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="light">{t('settings.appearance.themes.light')}</option>
                  <option value="dark">{t('settings.appearance.themes.dark')}</option>
                  <option value="auto">{t('settings.appearance.themes.auto')}</option>
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel color={textColor}>{t('settings.appearance.language')}</FormLabel>
                <Select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="zh-CN">{t('settings.appearance.languages.zhCN')}</option>
                  <option value="en-US">{t('settings.appearance.languages.enUS')}</option>
                  <option value="ja-JP">{t('settings.appearance.languages.jaJP')}</option>
                </Select>
              </FormControl>
            </VStack>
          </CardBody>
        </Card>

        {/* 账户信息 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              {t('settings.account.title')}
            </Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing="16px" align="stretch">
              <HStack spacing="16px">
                <Avatar size="lg" name="用户" />
                <VStack align="start" spacing="4px">
                  <Heading size="sm" color={textColor}>
                    用户
                  </Heading>
                  <Text color="gray.500" fontSize="sm">
                    user@example.com
                  </Text>
                  <Badge colorScheme="green" size="sm">
                    {t('settings.account.status.active')}
                  </Badge>
                </VStack>
              </HStack>
              <Divider />
              <VStack spacing="12px" align="stretch">
                <HStack justify="space-between">
                  <Text color="gray.500">{t('settings.account.type')}</Text>
                  <Text color={textColor} fontWeight="medium">
                    {t('settings.account.types.standard')}
                  </Text>
                </HStack>
                <HStack justify="space-between">
                  <Text color="gray.500">{t('settings.account.registrationDate')}</Text>
                  <Text color={textColor} fontWeight="medium">
                    2024-01-01
                  </Text>
                </HStack>
                <HStack justify="space-between">
                  <Text color="gray.500">{t('settings.account.lastLogin')}</Text>
                  <Text color={textColor} fontWeight="medium">
                    2024-01-15 14:30
                  </Text>
                </HStack>
              </VStack>
            </VStack>
          </CardBody>
        </Card>
      </Flex>
    </Box>
  );
} 