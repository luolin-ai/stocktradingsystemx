'use client';
import React from 'react';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Text,
  HStack,
  Icon,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { MdHome, MdChevronRight } from 'react-icons/md';

interface BreadcrumbProps {
  items: Array<{
    label: string;
    href?: string;
  }>;
}

export default function INNOXBreadcrumb({ items }: BreadcrumbProps) {
  const { t } = useTranslation();

  return (
    <Breadcrumb
      spacing="8px"
      separator={<Icon as={MdChevronRight} color="gray.500" />}
    >
      <BreadcrumbItem>
        <BreadcrumbLink href="/innox/dashboard" color="brand.500">
          <HStack spacing={1}>
            <Icon as={MdHome} />
            <Text>{t('navigation.dashboard')}</Text>
          </HStack>
        </BreadcrumbLink>
      </BreadcrumbItem>
      
      {items.map((item, index) => (
        <BreadcrumbItem key={index} isCurrentPage={index === items.length - 1}>
          {item.href ? (
            <BreadcrumbLink href={item.href}>
              {item.label}
            </BreadcrumbLink>
          ) : (
            <Text color="gray.600">{item.label}</Text>
          )}
        </BreadcrumbItem>
      ))}
    </Breadcrumb>
  );
} 