"use client";

import React from 'react';
import { HStack, Button, useColorModeValue } from '@chakra-ui/react';

export interface PillTabItem {
	key: string;
	label: string;
	disabled?: boolean;
}

export default function PillTabs(props: { items: PillTabItem[]; activeKey: string; onChangeAction: (k: string) => void; }) {
	const activeBg = useColorModeValue('gray.100', 'whiteAlpha.200');
	return (
		<HStack spacing={2}>
			{props.items.map((it) => (
				<Button key={it.key} size="sm" isDisabled={it.disabled} variant={props.activeKey===it.key? 'solid':'ghost'} bg={props.activeKey===it.key? activeBg: undefined} onClick={() => props.onChangeAction(it.key)}>
					{it.label}
				</Button>
			))}
		</HStack>
	);
} 