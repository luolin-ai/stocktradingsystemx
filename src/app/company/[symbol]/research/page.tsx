"use client";

import React, { useEffect } from 'react';
import { Box, HStack, Button, useColorModeValue, Show, Hide, Select } from '@chakra-ui/react';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import { useResearchStore } from '../../_store/researchStore';
import Link from 'next/link';

export default function ResearchPageEntry() {
	const pathname = usePathname();
	const sp = useSearchParams();
	const router = useRouter();
	const { activeTab, setActiveTab, mobileSubTab, setMobileSubTab, hasMorningstar } = useResearchStore();
	const symbol = decodeURIComponent(pathname.split('/')[2] || sp.get('symbol') || '0700:HK');
	const tabBg = useColorModeValue('gray.100','whiteAlpha.200');

	useEffect(() => {
		// 初始：如果存在 Morningstar，優先顯示其 Tab
		if (hasMorningstar && activeTab !== 'Morningstar Report') setActiveTab('Morningstar Report');
	}, [hasMorningstar]);

	return (
		<Box px={{ base: 4, md: 6 }} py={{ base: 4, md: 6 }}>
			{/* 主 Tab */}
			<HStack spacing={2} mb={4}>
				<Button size="sm" variant={activeTab==='Morningstar Report'?'solid':'ghost'} bg={activeTab==='Morningstar Report'?tabBg:undefined} onClick={() => setActiveTab('Morningstar Report')} isDisabled={!hasMorningstar}>Morningstar Report</Button>
				<Button size="sm" variant={activeTab==='AI Generated Report'?'solid':'ghost'} bg={activeTab==='AI Generated Report'?tabBg:undefined} onClick={() => setActiveTab('AI Generated Report')}>AI Generated Report</Button>
			</HStack>

			{/* 行動端子分頁（僅 Morningstar） */}
			<Hide above="lg">
				{activeTab==='Morningstar Report' && (
					<Select size="sm" maxW="220px" mb={3} value={mobileSubTab} onChange={(e) => setMobileSubTab(e.target.value as any)}>
						<option value="Report">Report</option>
						<option value="AI Content">AI Content</option>
					</Select>
				)}
			</Hide>

			{/* 內容區：暫用我們現有的 research 與 investor-relations/AI 摘要區合成 */}
			{activeTab==='AI Generated Report' && (
				<Box>
					<Link href={`/innox/charting/research?symbol=${encodeURIComponent(symbol)}`} prefetch>
						<Button size="sm">打開 AI 報告（內部頁）</Button>
					</Link>
				</Box>
			)}

			{activeTab==='Morningstar Report' && (
				<Box>
					{/* 這裡預留接入 Morningstar PDF viewer 與側邊欄的容器；暫以占位符呈現 */}
					<Box borderWidth="1px" borderColor={useColorModeValue('gray.200','whiteAlpha.200')} borderRadius="md" p={4}>
						該公司 Morningstar 報告容器（待接入資料源與 PDF Viewer）。
					</Box>
				</Box>
			)}
		</Box>
	);
} 