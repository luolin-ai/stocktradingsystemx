"use client";

import React from 'react';
import { Box, Divider, useColorModeValue } from '@chakra-ui/react';
import HeaderBar from './_components/HeaderBar';
import TabNav from './_components/TabNav';

export default function Layout({ children }: { children: React.ReactNode }) {
	const stickyBg = useColorModeValue('white', 'navy.800');
	const stickyBorder = useColorModeValue('gray.200', 'whiteAlpha.200');
	return (
		<Box px={{ base: 2, md: 3 }} py={{ base: 3, md: 4 }}>
			<Box maxW="1760px" mx="auto">
				<HeaderBar />
			</Box>
			<Box position="sticky" top={0} zIndex={10} bg={stickyBg} borderBottomWidth="1px" borderColor={stickyBorder} boxShadow={{ base: 'sm', md: 'none' }}>
				<Box maxW="1760px" mx="auto" px={{ base: 2, md: 0 }} py={{ base: 2, md: 3 }}>
					<TabNav />
				</Box>
			</Box>
			<Box maxW="1760px" mx="auto" mt={{ base: 2, md: 3 }} px={{ base: 2, md: 0 }}>
				<Divider mb={{ base: 2, md: 3 }} />
				{children}
			</Box>
		</Box>
	);
} 