"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { HStack, useColorModeValue, Box, Text } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

const TABS = [
	{ href: '/innox/charting/overview', label: 'innox/charting:tabs.overview' },
	{ href: '/innox/charting/financials', label: 'innox/charting:tabs.financials' },
	{ href: '/innox/charting/ai', label: 'innox/charting:tabs.ai' },
	{ href: '/innox/charting/dcf', label: 'innox/charting:tabs.dcf' },
];

export default function TabNav() {
	const { t: tt } = useTranslation();
	const pathname = usePathname();
	const sp = useSearchParams();
	const symbol = sp.get('symbol') || '0700:HK';
	const name = sp.get('name') || '';
	const inactiveColor = useColorModeValue('gray.700', 'gray.200');
	const activeColor = useColorModeValue('brand.600', 'brand.300');
	const underline = useColorModeValue('brand.500', 'brand.400');

	return (
		<Box pb={0} position="relative">
			<HStack spacing={{ base: 5, md: 8 }} mb={0} align="flex-end" justify="flex-start" w="100%" pl={{ base: 4, md: 6 }}>
				{TABS.map((tab) => {
					const isActive = pathname?.startsWith(tab.href);
					const namePart = name ? `&name=${encodeURIComponent(name)}` : '';
					const href = `${tab.href}?symbol=${encodeURIComponent(symbol)}${namePart}`;
					return (
						<Link key={tab.href} href={href} prefetch>
							<Box as="span" position="relative" pb={2} cursor="pointer" display="inline-block">
								<Text fontSize={{ base: 'lg', md: 'xl' }} fontWeight="800" color={isActive ? activeColor : inactiveColor}>
									{tt(tab.label)}
								</Text>
								{isActive && (
									<Box position="absolute" bottom={{ base: '-6px', md: '-8px' }} left="50%" transform="translateX(-50%)" w="56px" h="4px" bg={underline} borderRadius="full" />
								)}
							</Box>
						</Link>
					);
				})}
			</HStack>
		</Box>
	);
}  