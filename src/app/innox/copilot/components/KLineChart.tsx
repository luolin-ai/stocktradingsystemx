"use client";
import React, { useMemo } from 'react';
import { Box } from '@chakra-ui/react';
import TVLikeChart, { CandleData, VolumeData } from './TVLikeChart';

export interface CandlePoint {
  x: Date | string | number;
  y: [number, number, number, number]; // [open, high, low, close]
}
export interface VolumePoint {
  x: Date | string | number;
  y: number;
  fillColor?: string;
}

export interface KLineChartProps {
  symbol: string;
  candles: CandlePoint[];
  volumes?: VolumePoint[];
  height?: number; // 最小高度（像素），在寬度很窄時兜底
  aspectRatio?: number; // 寬:高 比例，如 1.42 對應 947:666
}

const KLineChart: React.FC<KLineChartProps> = ({ symbol, candles, volumes = [], height = 420, aspectRatio }) => {
  // 转换数据格式：从 Apex 格式转换为 TVLikeChart 格式
  const tvCandles: CandleData[] = useMemo(() => {
    return candles.map(candle => ({
      time: typeof candle.x === 'number' 
        ? candle.x 
        : Math.floor(new Date(candle.x).getTime() / 1000), // 转换为秒级时间戳
      open: candle.y[0],
      high: candle.y[1],
      low: candle.y[2],
      close: candle.y[3]
    }));
  }, [candles]);

  const tvVolumes: VolumeData[] = useMemo(() => {
    return volumes.map(volume => ({
      time: typeof volume.x === 'number' 
        ? volume.x 
        : Math.floor(new Date(volume.x).getTime() / 1000), // 转换为秒级时间戳
      value: volume.y
    }));
  }, [volumes]);

  const ratio = aspectRatio && aspectRatio > 0 ? aspectRatio : undefined;

  return (
    <Box w="100%" minW={0} minH={`${height}px`} sx={ratio ? ({ aspectRatio: String(ratio) } as any) : undefined}>
      <TVLikeChart 
        symbol={symbol} 
        candles={tvCandles} 
        volumes={tvVolumes} 
        height={height} 
        showMA={true}
        maPeriods={[15, 30, 60]}
      />
    </Box>
  );
};

export default KLineChart; 