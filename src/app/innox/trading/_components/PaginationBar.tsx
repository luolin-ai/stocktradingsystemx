"use client";

import { HStack, Button, Select, Text } from '@chakra-ui/react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export default function PaginationBar(props: {
  page: number;
  limit: number;
  total: number;
  isLoading?: boolean;
  onPageChangeAction: (page: number) => void;
  onLimitChangeAction?: (limit: number) => void;
}) {
  const { t } = useTranslation('innox/trading');
  const { page, limit, total, isLoading, onPageChangeAction, onLimitChangeAction } = props;
  const totalPages = useMemo(() => Math.max(1, Math.ceil((total || 0) / Math.max(1, limit))), [total, limit]);
  const pageInfo = t('import.table.pageInfo', { page, totalPages, total }) as string;

  return (
    <HStack justify="space-between" w="100%">
      <Text fontSize="xs" color="gray.500">{pageInfo}</Text>
      <HStack>
        {onLimitChangeAction && (
          <>
            <Text fontSize="sm" color="secondaryGray.700">{t('common.perPage')}</Text>
            <Select size="sm" value={limit} onChange={(e)=> onLimitChangeAction?.(Number(e.target.value))} width="88px">
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </Select>
          </>
        )}
        <Button size="sm" onClick={()=> onPageChangeAction(Math.max(1, page-1))} isDisabled={page<=1 || !!isLoading}>{t('common.prevPage')}</Button>
        <Button size="sm" onClick={()=> onPageChangeAction(Math.min(totalPages, page+1))} isDisabled={page>=totalPages || !!isLoading}>{t('common.nextPage')}</Button>
      </HStack>
    </HStack>
  );
} 