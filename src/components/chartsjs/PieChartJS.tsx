"use client";

import React, { useEffect, useRef } from 'react';
import { useColorModeValue, Flex, Text } from '@chakra-ui/react';

async function ensureChart() {
	if (typeof window === 'undefined') return null as any;
	const w = window as any;
	if (w.Chart) return w.Chart;
	await new Promise<void>((resolve, reject) => {
		const s = document.createElement('script'); s.src = '/vendor/chart.umd.min.js'; s.async = true;
		s.onload = () => resolve(); s.onerror = reject; document.body.appendChild(s);
	});
	return (window as any).Chart;
}

export default function PieChartJS(props: { values: number[]; labels: string[]; height?: number | string }) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const bgColors = ['#01B574', '#FF5757', '#6AD2FF', '#E1E9F8'];
	const textColor = useColorModeValue('#2B3674', '#FFFFFF');

	useEffect(() => {
		let chart: any;
		(async () => {
			const Chart = await ensureChart(); if (!Chart || !canvasRef.current) return;
			const sum = props.values.reduce((a,b)=> a + (isFinite(b)?b:0), 0);
			if (sum <= 0) return;
			const ctx = canvasRef.current.getContext('2d'); if (!ctx) return;
			try { const existed = (Chart as any).getChart?.(ctx.canvas); if (existed) existed.destroy(); } catch {}
			chart = new Chart(ctx, {
				type: 'doughnut',
				data: { labels: props.labels, datasets: [{ data: props.values, backgroundColor: bgColors }] },
				options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: textColor } } } },
			});
		})();
		return () => { try { const Chart = (window as any)?.Chart; if (chart) chart.destroy(); else if (Chart && canvasRef.current) { const e = Chart.getChart?.(canvasRef.current); e?.destroy(); } } catch {} };
	}, [JSON.stringify(props.labels), JSON.stringify(props.values), textColor]);

	const sum = props.values.reduce((a,b)=> a + (isFinite(b)?b:0), 0);
	if (sum <= 0) {
		return (
			<Flex align="center" justify="center" w="100%" h={typeof props.height === 'number' ? `${props.height}px` : props.height || '220px'}>
				<Text fontSize="sm" color="secondaryGray.600">暫無數據</Text>
			</Flex>
		);
	}
	return <div style={{ width: '100%', height: typeof props.height === 'number' ? `${props.height}px` : props.height || '220px' }}><canvas ref={canvasRef} /></div>;
} 