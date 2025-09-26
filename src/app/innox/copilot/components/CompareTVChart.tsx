"use client";
import React, { useEffect, useRef } from 'react';
import { Box, useColorModeValue } from '@chakra-ui/react';
import { createChart, ColorType, ISeriesApi } from 'lightweight-charts';

export interface CompareSeries {
  symbol: string;
  data: { time: number; value: number }[]; // time: seconds, value: % return (e.g. 0.0 -> 0%, 0.12 -> 12%)
  color?: string;
}

export interface CompareTVChartProps {
  series: CompareSeries[];
  height?: number;
}

const palette = [
  '#e11d48', '#2563eb', '#059669', '#d97706', '#7c3aed', '#0ea5e9', '#ef4444', '#16a34a', '#f59e0b', '#8b5cf6'
];

const CompareTVChart: React.FC<CompareTVChartProps> = ({ series, height = 300 }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ReturnType<typeof createChart> | null>(null);
  const linesRef = useRef<ISeriesApi<'Line'>[]>([]);

  const bg = useColorModeValue('#ffffff', '#111827');
  const text = useColorModeValue('#4a5568', '#e5e7eb');
  const grid = useColorModeValue('#f0f0f0', '#1f2937');

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height,
      layout: { background: { type: ColorType.Solid, color: bg }, textColor: text },
      grid: { vertLines: { color: grid }, horzLines: { color: grid } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.1, bottom: 0.1 } },
      timeScale: { borderVisible: false, rightOffset: 6, barSpacing: 8 },
      crosshair: { mode: 1 },
    });
    chartRef.current = chart;

    const ro = new ResizeObserver(() => {
      if (!containerRef.current || !chartRef.current) return;
      chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
    });
    ro.observe(containerRef.current);

    return () => { ro.disconnect(); chart.remove(); chartRef.current = null; linesRef.current = []; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!chartRef.current) return;
    // 清理旧线
    linesRef.current.forEach(l => (chartRef.current as any).removeSeries(l));
    linesRef.current = [];

    series.forEach((s, i) => {
      const color = s.color || palette[i % palette.length];
      const line = chartRef.current!.addLineSeries({ color, lineWidth: 2 });
      line.setData(s.data.map(p => ({ time: p.time, value: Math.round(p.value * 1000) / 1000 })) as any);
      linesRef.current.push(line);
    });

    chartRef.current.timeScale().fitContent();
  }, [series]);

  return <Box ref={containerRef} w="100%" h={`${height}px`} />;
};

export default CompareTVChart; 