import React from 'react';
import { Box, Skeleton, useColorModeValue } from '@chakra-ui/react';

export default function LoadingBlock(props: { height?: string | number }) {
	const bg = useColorModeValue('gray.100', 'whiteAlpha.100');
	return (
		<Box w="full" borderRadius="md" bg={bg}>
			<Skeleton height={props.height || '240px'} borderRadius="md" speed={0.9} />
		</Box>
	);
} 