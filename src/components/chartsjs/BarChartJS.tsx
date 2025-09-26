"use client";

import React, { useEffect, useRef } from 'react';
import { useColorModeValue } from '@chakra-ui/react';

async function ensureChart() {
	if (typeof window === 'undefined') return null as any;
	const w = window as any;
	if (w.Chart) return w.Chart;
	await new Promise<void>((resolve, reject) => {
		const s = document.createElement('script');
		s.src = '/vendor/chart.umd.min.js'; s.async = true;
		s.onload = () => resolve(); s.onerror = reject;
		document.body.appendChild(s);
	});
	return (window as any).Chart;
}

export default function BarChartJS(props: { labels: string[]; values: number[]; height?: number | string; sampleEvery?: number }) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const gridColor = useColorModeValue('rgba(163, 174, 208, 0.4)', 'rgba(255,255,255,0.2)');
	const textColor = useColorModeValue('#2B3674', '#FFFFFF');

	useEffect(() => {
		let chart: any; let disposed = false;
		(async () => {
			const Chart = await ensureChart(); if (!Chart || !canvasRef.current) return;
			const ctx = canvasRef.current.getContext('2d'); if (!ctx) return;
			// 如果該 canvas 已有實例，先銷毀（避免 StrictMode 下重複初始化報錯）
			try { const existed = (Chart as any).getChart?.(ctx.canvas); if (existed) existed.destroy(); } catch {}
			const colors = props.values.map(v=> v>=0 ? '#01B574' : '#FF5757');
			chart = new Chart(ctx, {
				type: 'bar',
				data: { labels: props.labels, datasets: [{ label: 'P&L', data: props.values, backgroundColor: colors, borderWidth: 0 }] },
				options: {
					responsive: true,
					maintainAspectRatio: false,
					layout: { padding: { bottom: 16 } },
					plugins: { legend: { display: false }, tooltip: { intersect: false } },
					scales: {
						x: { grid: { display: false }, offset: true, ticks: { color: textColor, maxRotation: 0, maxTicksLimit: 8, padding: 8, callback: (val: any, i: number) => {
								const raw = String((props.labels || [])[i] ?? '');
								if (Number.isFinite(props.sampleEvery) && props.sampleEvery && props.sampleEvery > 1) {
									return i % props.sampleEvery === 0 ? raw : '';
								}
								return raw;
							} } },
						y: { grid: { display: true, color: gridColor }, ticks: { color: textColor } },
					},
				},
			});
		})();
		return () => { disposed = true; try { const Chart = (window as any)?.Chart; if (chart) chart.destroy(); else if (Chart && canvasRef.current) { const e = Chart.getChart?.(canvasRef.current); e?.destroy(); } } catch {} };
	}, [JSON.stringify(props.labels), JSON.stringify(props.values), gridColor, textColor, props.sampleEvery]);

	return <div style={{ width: '100%', height: typeof props.height === 'number' ? `${props.height}px` : props.height || '260px' }}><canvas ref={canvasRef} /></div>;
} 