'use client';

import { Box, Flex, Text, VStack, HStack, Card, CardBody, CardHeader, Heading, useColorModeValue, Button, SimpleGrid, FormControl, FormLabel, Input, Avatar, Badge } from '@chakra-ui/react';
import { useEffect, useState } from 'react';
import { GET, PUT } from '../../../utils/api/request';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from 'components/innox/LanguageSwitcher';

export default function SettingsPage() {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<any>(null);
  const [phone, setPhone] = useState<string>('');
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState<boolean>(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  useEffect(() => {
    (async () => {
      const res = await GET<{ user: any }>('/api/auth/profile');
      if (res.success && res.data) {
        setProfile(res.data.user);
        setPhone(res.data.user.phone || '');
        setFirstName(res.data.user.firstName || '');
        setLastName(res.data.user.lastName || '');
        setCompanyName(res.data.user.companyName || '');
      }
    })();
  }, []);

  return (
    <Box pt={{ base: '24px', md: '24px', xl: '24px' }} px={{ base: '20px', md: '20px' }}>
      <SimpleGrid mb="20px" columns={{ sm: 1, md: 1, lg: 2 }} spacing={{ base: '20px', xl: '20px' }}>
        {/* 左列：Profile + Information */}
        <Flex direction="column">
          {/* Profile */}
          <Card mb="20px" bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <HStack spacing="16px">
                <Avatar size="lg" name={`${firstName} ${lastName}`.trim() || profile?.email || 'User'} />
                <VStack align="start" spacing="4px">
                  <Heading size="sm" color={textColor}>{`${firstName} ${lastName}`.trim() || profile?.email || '-'}</Heading>
                  <Text color="gray.500" fontSize="sm">{profile?.email || '-'}</Text>
                  <Badge colorScheme="green" size="sm">{t(`innox/settings:account.status.${(profile?.membershipStatus || 'pending')}`)}</Badge>
                </VStack>
              </HStack>
            </CardBody>
          </Card>

          {/* Information */}
          <FormControl>
            <Card mb="20px" bg={bgColor} border="1px" borderColor={borderColor}>
              <CardBody>
                <Flex direction="column" mb="10px">
                  <Heading size="md" color={textColor}>{t('innox/settings:account.title')}</Heading>
                  <Text mt="6px" color="gray.500" fontSize="sm">{t('innox/settings:subtitle')}</Text>
                </Flex>
                <SimpleGrid columns={{ sm: 1, md: 2 }} spacing={{ base: '20px', xl: '20px' }}>
                  <FormControl>
                    <FormLabel color={textColor}>{t('innox/settings:account.firstName')}</FormLabel>
                    <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </FormControl>
                  <FormControl>
                    <FormLabel color={textColor}>{t('innox/settings:account.lastName')}</FormLabel>
                    <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </FormControl>
                  <FormControl>
                    <FormLabel color={textColor}>{t('innox/settings:account.companyName')}</FormLabel>
                    <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                  </FormControl>
                  <FormControl>
                    <FormLabel color={textColor}>{t('innox/settings:account.phone')}</FormLabel>
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </FormControl>
                </SimpleGrid>
                <HStack justify="flex-end" mt="16px">
                  <Button isLoading={savingProfile} onClick={async () => { setSavingProfile(true); await PUT('/api/auth/profile', { firstName, lastName, companyName, phone }); setSavingProfile(false); }}>{t('innox/settings:actions.save')}</Button>
                </HStack>
              </CardBody>
            </Card>
          </FormControl>

        </Flex>

        {/* 右列：Appearance(Lang) + Password */}
        <Flex direction="column">
          {/* 外观与语言配置卡片 */}
          <Card mb="20px" bg={bgColor} border="1px" borderColor={borderColor}>
            <CardHeader><Heading size="md" color={textColor}>{t('innox/settings:appearance.title')}</Heading></CardHeader>
            <CardBody>
              <Text color="gray.500" fontSize="sm" mb="12px">{t('innox/settings:sections.appearance.description')}</Text>
              <VStack align="stretch" spacing={4}>
                {/* 語言 */}
                <HStack>
                  <Text w="120px" color={textColor}>{t('innox/settings:languagePanel.title')}</Text>
                  <LanguageSwitcher />
                </HStack>
              </VStack>
            </CardBody>
          </Card>

          {/* Password */}
          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <Flex direction="column" mb="10px">
                <Heading size="md" color={textColor}>{t('innox/settings:security.title')}</Heading>
                <Text mt="6px" color="gray.500" fontSize="sm">{t('innox/settings:subtitle')}</Text>
              </Flex>
              <VStack spacing={4} align="stretch">
                <FormControl>
                  <FormLabel color={textColor}>{t('innox/settings:security.oldPassword')}</FormLabel>
                  <Input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} />
                </FormControl>
                <FormControl>
                  <FormLabel color={textColor}>{t('innox/settings:security.newPassword')}</FormLabel>
                  <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </FormControl>
                <FormControl>
                  <FormLabel color={textColor}>{t('innox/settings:security.confirmPassword')}</FormLabel>
                  <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                </FormControl>
                <HStack justify="flex-end">
                  <Button isLoading={savingPassword} onClick={async () => { if (newPassword !== confirmPassword) return; setSavingPassword(true); await fetch('/api/auth/update-password', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('auth-token') || sessionStorage.getItem('auth-token') || ''}` }, body: JSON.stringify({ oldPassword, newPassword }) }); setSavingPassword(false); setOldPassword(''); setNewPassword(''); setConfirmPassword(''); }}>{t('innox/settings:actions.save')}</Button>
                </HStack>
              </VStack>
            </CardBody>
          </Card>
        </Flex>
      </SimpleGrid>
      
      </Box>
  );
} 