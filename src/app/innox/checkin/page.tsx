'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Heading, HStack, Stat, StatHelpText, StatLabel, StatNumber, Text, useColorModeValue, useToast } from '@chakra-ui/react';

export default function CheckinPage() {
	const [loading, setLoading] = useState(false);
	const [posting, setPosting] = useState(false);
	const [exportingPng, setExportingPng] = useState(false);
	const [exportingPdf, setExportingPdf] = useState(false);
	const [data, setData] = useState<{ streak: number; points: number; lastDateKey?: string | null; checkedToday?: boolean } | null>(null);
	const textSecondary = useColorModeValue('gray.500', 'secondaryGray.500');
	const toast = useToast();
	const containerRef = useRef<HTMLDivElement | null>(null);

	async function fetchStatus() {
		try {
			setLoading(true);
			const r = await fetch('/api/innox/user/checkin', { method: 'GET' });
			const j = await r.json();
			if (!r.ok || !j?.success) throw new Error(j?.error || '獲取簽到狀態失敗');
			setData(j.data);
		} catch (e) {
			toast({ title: '錯誤', description: String(e), status: 'error' });
		} finally { setLoading(false); }
	}

	async function doCheckin() {
		try {
			setPosting(true);
			const r = await fetch('/api/innox/user/checkin', { method: 'POST' });
			const j = await r.json();
			if (!r.ok || !j?.success) throw new Error(j?.error || '簽到失敗');
			setData(j.data);
			toast({ title: '簽到成功', description: `獲得 ${j.data.gain || 10} 積分${j.data.bonus ? '（連簽加成）' : ''}`, status: 'success' });
		} catch (e) {
			toast({ title: '錯誤', description: String(e), status: 'error' });
		} finally { setPosting(false); }
	}

	async function exportPNG() {
		try {
			setExportingPng(true);
			const el = containerRef.current;
			if (!el) throw new Error('找不到導出區域');
			const html2canvas = (await import('html2canvas')).default;
			const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff' });
			const url = canvas.toDataURL('image/png');
			const a = document.createElement('a');
			a.href = url;
			a.download = `checkin_${new Date().toISOString().slice(0,10)}.png`;
			a.click();
			URL.revokeObjectURL(url);
			toast({ title: '已導出PNG', status: 'success' });
		} catch (e) {
			toast({ title: '導出失敗', description: String(e), status: 'error' });
		} finally { setExportingPng(false); }
	}

	async function exportPDF() {
		try {
			setExportingPdf(true);
			const el = containerRef.current;
			if (!el) throw new Error('找不到導出區域');
			const html2canvas = (await import('html2canvas')).default;
			const { jsPDF } = await import('jspdf');
			const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff' });
			const imgData = canvas.toDataURL('image/png');
			const pdf = new jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });
			const pageW = pdf.internal.pageSize.getWidth();
			const pageH = pdf.internal.pageSize.getHeight();
			const margin = 24;
			const imgW = pageW - margin * 2;
			const ratio = canvas.height / canvas.width;
			const imgH = imgW * ratio;
			let y = margin;
			let remaining = imgH;
			let srcY = 0;
			const sliceH = (pageH - margin * 2);
			// 簡易多頁切片
			if (imgH <= sliceH) {
				pdf.addImage(imgData, 'PNG', margin, y, imgW, imgH);
			} else {
				// 逐頁繪製切片
				while (remaining > 0) {
					const pageCanvas = document.createElement('canvas');
					pageCanvas.width = canvas.width;
					pageCanvas.height = Math.min(canvas.height - srcY, Math.round(sliceH * (canvas.width / imgW)));
					const ctx = pageCanvas.getContext('2d');
					if (!ctx) break;
					ctx.drawImage(canvas, 0, srcY, canvas.width, pageCanvas.height, 0, 0, pageCanvas.width, pageCanvas.height);
					const pageImg = pageCanvas.toDataURL('image/png');
					const pageImgH = (pageCanvas.height / pageCanvas.width) * imgW;
					pdf.addImage(pageImg, 'PNG', margin, margin, imgW, pageImgH);
					remaining -= pageImgH;
					srcY += pageCanvas.height;
					if (remaining > 0) pdf.addPage();
				}
			}
			pdf.save(`checkin_${new Date().toISOString().slice(0,10)}.pdf`);
			toast({ title: '已導出PDF', status: 'success' });
		} catch (e) {
			toast({ title: '導出失敗', description: String(e), status: 'error' });
		} finally { setExportingPdf(false); }
	}

	useEffect(() => { fetchStatus(); }, []);

	return (
		<Box ref={containerRef}>
			<Heading size="md" mb={3}>每日簽到</Heading>
			<Text fontSize="sm" color={textSecondary} mb={4}>簽到可獲得積分，連續簽到有額外加成。</Text>
			<HStack spacing={6} mb={4} alignItems="stretch">
				<Stat>
					<StatLabel>連續天數</StatLabel>
					<StatNumber>{data?.streak ?? 0}</StatNumber>
					<StatHelpText>上次：{data?.lastDateKey || '—'}</StatHelpText>
				</Stat>
				<Stat>
					<StatLabel>積分</StatLabel>
					<StatNumber>{data?.points ?? 0}</StatNumber>
					<StatHelpText>{data?.checkedToday ? '今日已簽到' : '今日未簽到'}</StatHelpText>
				</Stat>
			</HStack>
			<HStack spacing={3}>
				<Button onClick={doCheckin} isLoading={posting} isDisabled={data?.checkedToday}> {data?.checkedToday ? '今日已簽到' : '立即簽到'} </Button>
				<Button variant="outline" onClick={exportPNG} isLoading={exportingPng}>導出 PNG</Button>
				<Button variant="outline" onClick={exportPDF} isLoading={exportingPdf}>導出 PDF</Button>
			</HStack>
		</Box>
	);
} 