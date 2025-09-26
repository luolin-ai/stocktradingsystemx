"use client";

import { Card, CardBody, CardHeader, Heading, SimpleGrid, Text, VStack } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

export default function AccountCard(props: { account?: any; statement?: any }) {
  const { t } = useTranslation('innox/trading');
  const { account, statement } = props;
  if (!account && !statement) return null;
  return (
    <Card>
      <CardHeader>
        <Heading size="sm">{t('account.title')}</Heading>
      </CardHeader>
      <CardBody>
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2}>
          <Field label={t('account.name')} value={account?.name} />
          <Field label={t('account.number')} value={account?.accountNumber} />
          <Field label={t('account.type')} value={account?.accountType} />
          <Field label={t('account.baseCurrency')} value={account?.baseCurrency} />
          <Field label={t('account.statementTitle')} value={statement?.title} />
          <Field label={t('account.period')} value={statement?.period} />
          <Field label={t('account.preparedDate')} value={statement?.preparedDate} />
        </SimpleGrid>
      </CardBody>
    </Card>
  );
}

function Field({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <VStack align="start" spacing={0}>
      <Text color="gray.500" fontSize="sm">{label}</Text>
      <Text>{value}</Text>
    </VStack>
  );
} 