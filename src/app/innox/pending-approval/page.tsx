'use client';

import { Box, VStack, Heading, Text, Button, Icon, useColorModeValue } from '@chakra-ui/react';
import { MdInfo, MdLogout, MdRefresh } from 'react-icons/md';
import { useRouter } from 'next/navigation';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useTranslation } from 'react-i18next';

export default function PendingApprovalPage() {
  const bg = useColorModeValue('white', 'navy.800');
  const router = useRouter();
  const { logout, user } = useAuthContext();
  const { t } = useTranslation();
  
  // 判断是待审核还是过期会员
  const isExpired = user?.membershipStatus === 'expired';

  const handleRefresh = () => {
    router.refresh?.();
  };

  return (
    <Box maxW="800px" mx="auto" mt={16} p={8} bg={bg} borderRadius="16px" boxShadow="sm">
      <VStack spacing={4} align="start">
        <Heading size="lg" display="flex" alignItems="center" gap={3}>
          <Icon as={MdInfo} color={isExpired ? "red.400" : "orange.400"} />
          {isExpired 
            ? t('innox/pendingApproval:expiredTitle', { defaultValue: '会员已过期' }) 
            : t('innox/pendingApproval:title')}
        </Heading>
        <Text fontSize="md" color="gray.600">
          {isExpired 
            ? t('innox/pendingApproval:expiredDescription', { defaultValue: '您的会员已过期，请联系管理员续费或升级您的会员。' }) 
            : t('innox/pendingApproval:description')}
        </Text>
        <Text fontSize="sm" color="gray.500">
          {isExpired 
            ? t('innox/pendingApproval:expiredHint', { defaultValue: '续费后，您将重新获得系统的完整访问权限。' }) 
            : t('innox/pendingApproval:hint')}
        </Text>
        <VStack spacing={3} align="stretch" mt={2}>
          <Button leftIcon={<MdRefresh />} colorScheme="brand" onClick={handleRefresh}>{t('innox/pendingApproval:refresh')}</Button>
          <Button leftIcon={<MdLogout />} variant="outline" onClick={() => logout?.()}>{t('innox/pendingApproval:logout')}</Button>
        </VStack>
      </VStack>
    </Box>
  );
} 