"use client";

import React, { useEffect, useState } from 'react';
import {
	Box,
	Button,
	Drawer,
	DrawerBody,
	DrawerCloseButton,
	DrawerContent,
	DrawerHeader,
	DrawerOverlay,
	HStack,
	Icon,
	Spinner,
	Text,
	useColorModeValue,
	VStack,
	Divider,
} from '@chakra-ui/react';
import { MdAutoAwesome, MdRefresh } from 'react-icons/md';
import ReactMarkdown from 'react-markdown';

async function parseResponse(res: Response) {
	const ct = (res.headers.get('content-type') || '').toLowerCase();
	try {
		if (ct.includes('application/json')) return await res.json();
		const text = await res.text();
		try { return JSON.parse(text); } catch { return { success: res.ok, content: text }; }
	} catch {
		return { success: false, error: '解析服務器回應失敗' } as any;
	}
}

export default function AiReviewDrawer(props: { importId?: string; isOpen: boolean; onCloseAction: () => void }) {
	const { importId, isOpen, onCloseAction } = props;
	const [loading, setLoading] = useState(false);
	const [generating, setGenerating] = useState(false);
	const [error, setError] = useState<string | undefined>();
	const [content, setContent] = useState<string>('');
	const headerBg = useColorModeValue('white', 'navy.800');
	const border = useColorModeValue('gray.200', 'whiteAlpha.200');
	const headerAccent = useColorModeValue('brand.500', 'brand.400');

	async function load() {
		if (!importId) return;
		setLoading(true); setError(undefined);
		try {
			const res = await fetch(`/api/innox/trading/ai/review?importId=${encodeURIComponent(importId)}`);
			const data = await parseResponse(res);
			if (!res.ok || !data?.success) throw new Error(data?.error || '讀取失敗');
			setContent(String(data?.content || ''));
		} catch (e: any) {
			setError(String(e?.message || e));
		} finally { setLoading(false); }
	}
	async function regenerate() {
		if (!importId) return;
		setGenerating(true); setError(undefined);
		try {
			const res = await fetch('/api/innox/trading/ai/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ importId }) });
			const data = await parseResponse(res);
			if (!res.ok || !data?.success) throw new Error(data?.error || '生成失敗');
			setContent(String(data?.content || ''));
		} catch (e: any) { setError(String(e?.message || e)); } finally { setGenerating(false); }
	}

	useEffect(() => { if (isOpen) load(); }, [isOpen, importId]);

	const drawerChildren = (
		<>
			<DrawerOverlay />
			<DrawerContent>
				<DrawerCloseButton zIndex={2} top={2} right={2} />
				<DrawerHeader borderBottomWidth="1px" bg={headerBg} borderColor={border} py={3} pr="76px">
					<HStack justify="space-between">
						<HStack spacing={2}>
							<Icon as={MdAutoAwesome} color={headerAccent} />
							<Text fontWeight="700">AI 點評</Text>
						</HStack>
						<HStack>
							<Button size="sm" leftIcon={<Icon as={MdRefresh} />} onClick={regenerate} isLoading={generating} isDisabled={!importId} colorScheme="brand" variant="solid">重新生成</Button>
						</HStack>
					</HStack>
				</DrawerHeader>
				<DrawerBody pt={5} pb={8} px={{ base: 3, md: 4 }}>
					{loading ? (
						<VStack w="100%" h="100%" align="center" justify="center" spacing={3}>
							<Spinner />
							<Text fontSize="sm" color="secondaryGray.600">載入中…</Text>
						</VStack>
					) : error ? (
						<VStack align="start" spacing={2}>
							<Text color="red.500">{error}</Text>
							<Button size="sm" onClick={load}>重試</Button>
						</VStack>
					) : content ? (
						<Box className="markdown-body">
							<ReactMarkdown>{content}</ReactMarkdown>
						</Box>
					) : (
						<VStack align="start" spacing={2}>
							<Text fontSize="sm" color="secondaryGray.600">尚無點評，點擊右上角「重新生成」獲取 AI 點評。</Text>
							<Button size="sm" onClick={regenerate} isLoading={generating} isDisabled={!importId}>重新生成</Button>
						</VStack>
					)}
				</DrawerBody>
			</DrawerContent>
		</>
	);

	return (
		<Drawer isOpen={isOpen} placement="right" onClose={onCloseAction} size="lg" children={drawerChildren} />
	);
} 