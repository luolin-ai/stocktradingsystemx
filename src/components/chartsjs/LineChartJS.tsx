"use client";

import React, { useEffect, useRef } from 'react';
import { useColorModeValue } from '@chakra-ui/react';

function useChartJs(): Promise<any> {
	return new Promise((resolve, reject) => {
		if (typeof window === 'undefined') return resolve(null);
		const w = window as any;
		if (w.Chart && typeof w.Chart === 'function') return resolve(w.Chart);
		const existing = document.querySelector('script[data-chartjs="1"]') as HTMLScriptElement | null;
		if (existing) {
			existing.addEventListener('load', () => resolve((window as any).Chart));
			existing.addEventListener('error', reject);
			return;
		}
		const s = document.createElement('script');
		s.src = '/vendor/chart.umd.min.js';
		s.async = true;
		s.dataset.chartjs = '1';
		s.onload = () => resolve((window as any).Chart);
		s.onerror = reject;
		document.body.appendChild(s);
	});
}

export default function LineChartJS(props: {
	labels: string[];
	datasets: Array<{ label: string; data: number[]; borderColor?: string; backgroundColor?: string }>;
	height?: number | string;
	options?: any;
	tickStep?: number; // 每隔幾個顯示一個 x 軸標籤
	xLabelSuffix?: string; // x 軸單位顯示後綴
}) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const gridColor = useColorModeValue('rgba(163, 174, 208, 0.4)', 'rgba(255, 255, 255, 0.2)');
	const textColor = useColorModeValue('#2B3674', '#FFFFFF');

	useEffect(() => {
		let chart: any;
		let isDisposed = false;
		(async () => {
			const Chart = await useChartJs();
			if (!Chart || !canvasRef.current || isDisposed) return;
			const ctx = canvasRef.current.getContext('2d');
			if (!ctx) return;
			try { const existed = (Chart as any).getChart?.(ctx.canvas); if (existed) existed.destroy(); } catch {}
			chart = new Chart(ctx, {
				type: 'line',
				data: { labels: props.labels, datasets: props.datasets.map(ds => ({ ...ds, tension: 0.35, borderWidth: 2, fill: true, pointRadius: 0, backgroundColor: ds.backgroundColor || 'rgba(94, 114, 228, 0.15)' })) },
				options: {
					responsive: true,
					maintainAspectRatio: false,
					plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
					scales: {
						x: { grid: { display: true, color: gridColor }, offset: true, ticks: { color: textColor, maxRotation: 0, autoSkip: true, autoSkipPadding: 12, maxTicksLimit: 8, padding: 8, callback: (val: any, i: number) => {
								const step = Number.isFinite(props.tickStep) && props.tickStep && props.tickStep > 1 ? props.tickStep : 1;
								const raw = String((props.labels || [])[i] ?? '');
								if (step > 1) return i % step === 0 ? raw + (props.xLabelSuffix || '') : '';
								return raw + (props.xLabelSuffix || '');
							}}, },
						y: { grid: { display: true, color: gridColor }, ticks: { color: textColor } },
					},
					...props.options,
				},
			});
		})();
		return () => { isDisposed = true; try { const Chart = (window as any)?.Chart; if (chart) chart.destroy(); else if (Chart && canvasRef.current) { const e = Chart.getChart?.(canvasRef.current); e?.destroy(); } } catch {} };
	}, [props.labels, JSON.stringify(props.datasets), JSON.stringify(props.options), gridColor, textColor, props.tickStep, props.xLabelSuffix]);

	return (
		<div style={{ width: '100%', height: typeof props.height === 'number' ? `${props.height}px` : props.height || '300px' }}>
			<canvas ref={canvasRef} />
		</div>
	);
} 