import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

const readFile = promisify(fs.readFile);
const readdir = promisify(fs.readdir);

export interface StockData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockMetrics {
  ticker: string;
  name?: string;
  marketCap?: number;
  peRatio?: number;
  pbRatio?: number;
  dividendYield?: number;
  price: number;
  volume: number;
  avgVolume: number;
  rsi: number;
  macd: {
    macd: number;
    signal: number;
    histogram: number;
  };
  bollingerBands: {
    upper: number;
    middle: number;
    lower: number;
  };
  sma20: number;
  sma50: number;
  sma200: number;
  volatility: number;
  sharpeRatio: number;
}



export class StockDataService {
  private dataPath: string;
  private cache: Map<string, StockData[]> = new Map();

  constructor() {
    this.dataPath = path.join(process.cwd(), 'backend', 'us_stock_history');
  }

  /**
   * 获取所有可用的股票代码
   */
  async getAvailableStocks(): Promise<string[]> {
    try {
      const files = await readdir(this.dataPath);
      return files
        .filter(file => file.endsWith('.csv'))
        .map(file => file.replace('.csv', ''))
        .filter(ticker => !ticker.startsWith('.'));
    } catch (error) {
      console.error('Error reading stock directory:', error);
      return [];
    }
  }

  /**
   * 读取股票历史数据
   */
  async getStockData(ticker: string): Promise<StockData[]> {
    if (this.cache.has(ticker)) {
      return this.cache.get(ticker)!;
    }

    try {
      const filePath = path.join(this.dataPath, `${ticker}.csv`);
      const content = await readFile(filePath, 'utf-8');
      const lines = content.trim().split('\n');
      
      // 跳过标题行
      const data: StockData[] = lines.slice(1).map(line => {
        const [date, open, high, low, close, volume] = line.split(',');
        return {
          date,
          open: parseFloat(open),
          high: parseFloat(high),
          low: parseFloat(low),
          close: parseFloat(close),
          volume: parseInt(volume)
        };
      });

      this.cache.set(ticker, data);
      return data;
    } catch (error) {
      console.error(`Error reading stock data for ${ticker}:`, error);
      return [];
    }
  }

  /**
   * 计算移动平均线
   */
  private calculateSMA(data: number[], period: number): number[] {
    const sma: number[] = [];
    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        sma.push(NaN);
      } else {
        const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
        sma.push(sum / period);
      }
    }
    return sma;
  }

  /**
   * 计算RSI
   */
  private calculateRSI(data: number[], period: number = 14): number[] {
    const rsi: number[] = [];
    const gains: number[] = [];
    const losses: number[] = [];

    // 计算价格变化
    for (let i = 1; i < data.length; i++) {
      const change = data[i] - data[i - 1];
      gains.push(change > 0 ? change : 0);
      losses.push(change < 0 ? -change : 0);
    }

    // 计算RSI
    for (let i = 0; i < data.length; i++) {
      if (i < period) {
        rsi.push(NaN);
      } else {
        const avgGain = gains.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
        const avgLoss = losses.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
        
        if (avgLoss === 0) {
          rsi.push(100);
        } else {
          const rs = avgGain / avgLoss;
          rsi.push(100 - (100 / (1 + rs)));
        }
      }
    }

    return rsi;
  }

  /**
   * 计算MACD
   */
  private calculateMACD(data: number[], fastPeriod: number = 12, slowPeriod: number = 26, signalPeriod: number = 9) {
    const fastEMA = this.calculateEMA(data, fastPeriod);
    const slowEMA = this.calculateEMA(data, slowPeriod);
    
    const macdLine = fastEMA.map((fast, i) => fast - slowEMA[i]);
    const signalLine = this.calculateEMA(macdLine.filter(x => !isNaN(x)), signalPeriod);
    const histogram = macdLine.map((macd, i) => macd - (signalLine[i] || 0));

    return {
      macd: macdLine,
      signal: signalLine,
      histogram
    };
  }

  /**
   * 计算指数移动平均线
   */
  private calculateEMA(data: number[], period: number): number[] {
    const ema: number[] = [];
    const multiplier = 2 / (period + 1);

    for (let i = 0; i < data.length; i++) {
      if (i === 0) {
        ema.push(data[i]);
      } else {
        ema.push((data[i] * multiplier) + (ema[i - 1] * (1 - multiplier)));
      }
    }

    return ema;
  }

  /**
   * 计算布林带
   */
  private calculateBollingerBands(data: number[], period: number = 20, stdDev: number = 2) {
    const sma = this.calculateSMA(data, period);
    const upper: number[] = [];
    const lower: number[] = [];

    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        upper.push(NaN);
        lower.push(NaN);
      } else {
        const slice = data.slice(i - period + 1, i + 1);
        const mean = slice.reduce((a, b) => a + b, 0) / period;
        const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
        const standardDeviation = Math.sqrt(variance);
        
        upper.push(mean + (standardDeviation * stdDev));
        lower.push(mean - (standardDeviation * stdDev));
      }
    }

    return {
      upper,
      middle: sma,
      lower
    };
  }

  /**
   * 计算波动率
   */
  private calculateVolatility(data: number[], period: number = 20): number[] {
    const volatility: number[] = [];
    
    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        volatility.push(NaN);
      } else {
        const slice = data.slice(i - period + 1, i + 1);
        const returns = slice.slice(1).map((price, idx) => 
          (price - slice[idx]) / slice[idx]
        );
        const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
        const variance = returns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / returns.length;
        volatility.push(Math.sqrt(variance * 252)); // 年化波动率
      }
    }

    return volatility;
  }

  /**
   * 计算夏普比率
   */
  private calculateSharpeRatio(data: number[], riskFreeRate: number = 0.02): number[] {
    const returns = data.slice(1).map((price, idx) => 
      (price - data[idx]) / data[idx]
    );
    
    const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, b) => a + Math.pow(b - meanReturn, 2), 0) / returns.length;
    const stdDev = Math.sqrt(variance);
    
    const sharpeRatio = (meanReturn * 252 - riskFreeRate) / (stdDev * Math.sqrt(252));
    return Array(data.length).fill(sharpeRatio);
  }

  /**
   * 计算股票指标
   */
  async calculateStockMetrics(ticker: string): Promise<StockMetrics | null> {
    const data = await this.getStockData(ticker);
    if (data.length === 0) return null;

    const closes = data.map(d => d.close);
    const volumes = data.map(d => d.volume);
    const currentPrice = closes[closes.length - 1];
    const currentVolume = volumes[volumes.length - 1];

    // 计算技术指标
    const sma20 = this.calculateSMA(closes, 20);
    const sma50 = this.calculateSMA(closes, 50);
    const sma200 = this.calculateSMA(closes, 200);
    const rsi = this.calculateRSI(closes);
    const macd = this.calculateMACD(closes);
    const bollingerBands = this.calculateBollingerBands(closes);
    const volatility = this.calculateVolatility(closes);
    const sharpeRatio = this.calculateSharpeRatio(closes);

    // 获取最新值
    const latest = data.length - 1;
    
    return {
      ticker,
      price: currentPrice,
      volume: currentVolume,
      avgVolume: volumes.slice(-20).reduce((a, b) => a + b, 0) / 20,
      rsi: rsi[latest] || 0,
      macd: {
        macd: macd.macd[latest] || 0,
        signal: macd.signal[latest] || 0,
        histogram: macd.histogram[latest] || 0
      },
      bollingerBands: {
        upper: bollingerBands.upper[latest] || 0,
        middle: bollingerBands.middle[latest] || 0,
        lower: bollingerBands.lower[latest] || 0
      },
      sma20: sma20[latest] || 0,
      sma50: sma50[latest] || 0,
      sma200: sma200[latest] || 0,
      volatility: volatility[latest] || 0,
      sharpeRatio: sharpeRatio[latest] || 0
    };
  }
}

export const stockDataService = new StockDataService(); 