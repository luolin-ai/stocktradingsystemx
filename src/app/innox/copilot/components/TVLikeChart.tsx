"use client";
import React, { useEffect, useRef, useMemo } from 'react';
import { Box, useColorModeValue } from '@chakra-ui/react';
import { createChart, ColorType } from 'lightweight-charts';
import type { ISeriesApi } from 'lightweight-charts';

export interface CandleData {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface VolumeData {
  time: number; // Unix timestamp in seconds
  value: number;
}

export interface TVLikeChartProps {
  symbol: string;
  candles: CandleData[];
  volumes?: VolumeData[];
  height?: number;
  showMA?: boolean; // 是否显示均线
  maPeriods?: number[]; // 均线周期，默认 [15,30,60]
}

const TVLikeChart: React.FC<TVLikeChartProps> = ({ symbol, candles, volumes, height = 400, showMA = true, maPeriods = [15, 30, 60] }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ReturnType<typeof createChart> | null>(null);
  const candlestickSeriesRef = useRef<any>(null);
  const volumeSeriesRef = useRef<any>(null);
  const maSeriesRef = useRef<Record<number, any>>({});

  const bg = useColorModeValue('#ffffff', '#111827');
  const text = useColorModeValue('#4a5568', '#e5e7eb');
  const grid = useColorModeValue('#f0f0f0', '#1f2937');

  const normalizedPeriods = useMemo(() => Array.from(new Set((maPeriods || []).filter((n) => Number.isFinite(Number(n))).map((n) => Number(n))).values()).sort((a, b) => a - b), [maPeriods]);

  // 计算各周期均线数据（按需）
  const maDataMap = useMemo(() => {
    if (!showMA || candles.length === 0 || normalizedPeriods.length === 0) return {} as Record<number, { time: number; value: number }[]>;
    const map: Record<number, { time: number; value: number }[]> = {};

    const calc = (period: number) => {
      const result: { time: number; value: number }[] = [];
      for (let i = period - 1; i < candles.length; i++) {
        const sum = candles.slice(i - period + 1, i + 1).reduce((acc, c) => acc + c.close, 0);
        result.push({ time: candles[i].time, value: Math.round((sum / period) * 100) / 100 });
      }
      return result;
    };

    normalizedPeriods.forEach((p) => { map[p] = calc(p); });
    return map;
  }, [candles, showMA, normalizedPeriods]);

  const getMAColor = (p: number) => {
    if (p === 15) return '#ff9800';
    if (p === 30) return '#2196f3';
    if (p === 60) return '#9c27b0';
    // 其它周期给一个稳定颜色序列
    const palette = ['#e91e63', '#00bcd4', '#4caf50', '#ffc107'];
    return palette[p % palette.length];
  };

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor: text
      },
      grid: {
        vertLines: { color: grid },
        horzLines: { color: grid }
      },
      rightPriceScale: {
        borderVisible: false,
        scaleMargins: { top: 0.1, bottom: 0.2 }
      },
      timeScale: {
        borderVisible: false,
        rightOffset: 6,
        barSpacing: 8
      },
      crosshair: { mode: 1 },
      watermark: {
        visible: true,
        fontSize: 24,
        text: symbol,
        color: 'rgba(0, 0, 0, 0.1)',
        horzAlign: 'left',
        vertAlign: 'top'
      }
    });

    chartRef.current = chart;

    // K 线
    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350'
    });
    candlestickSeriesRef.current = candlestickSeries;

    // 均线（按需）
    if (showMA && normalizedPeriods.length) {
      normalizedPeriods.forEach((p) => {
        const series = chart.addLineSeries({ color: getMAColor(p), lineWidth: 2, title: `MA${p}` });
        maSeriesRef.current[p] = series;
      });
    }

    // 成交量
    if (volumes && volumes.length > 0) {
      const volumeSeries = chart.addHistogramSeries({ color: '#26a69a', priceFormat: { type: 'volume' }, priceScaleId: '' });
      volumeSeriesRef.current = volumeSeries;
      chart.priceScale('').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    }

    // 尺寸變化時，確保圖表寬度與容器一致
    const handleResize = () => {
      if (!containerRef.current || !chartRef.current) return;
      const w = containerRef.current.clientWidth;
      chartRef.current.resize(w, height);
    };

    const ro = new ResizeObserver(handleResize);
    ro.observe(containerRef.current);
    window.addEventListener('resize', handleResize);

    // 初始也跑一次，避免首次掛載時取到過小寬度
    handleResize();

    return () => {
      window.removeEventListener('resize', handleResize);
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      candlestickSeriesRef.current = null;
      volumeSeriesRef.current = null;
      // 清理均线实例
      Object.keys(maSeriesRef.current).forEach((k) => { maSeriesRef.current[Number(k)] = null; });
      maSeriesRef.current = { } as any;
    };
  }, [bg, text, grid, symbol, volumes, showMA, height, normalizedPeriods]);

  useEffect(() => {
    if (!chartRef.current || !candlestickSeriesRef.current) return;

    // K 线数据
    candlestickSeriesRef.current.setData(candles as any);

    // 均线数据（按需）
    if (showMA) {
      Object.entries(maDataMap).forEach(([period, data]) => {
        const p = Number(period);
        if (maSeriesRef.current[p]) {
          maSeriesRef.current[p].setData(data as any);
        }
      });
    }

    // 成交量
    if (volumeSeriesRef.current && volumes) {
      volumeSeriesRef.current.setData(volumes as any);
    }

    chartRef.current.timeScale().fitContent();
  }, [candles, maDataMap, volumes, showMA]);

  return <Box ref={containerRef} w="100%" h={`${height}px`} />;
};

export default TVLikeChart; 