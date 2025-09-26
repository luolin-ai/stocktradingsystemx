import { GET, POST, PUT, DELETE } from './request';

// 交易数据类型定义
export interface TradingData {
  id: string;
  userId: string;
  symbol: string;
  date: string;
  time: string;
  quantity: number;
  price: number;
  side: 'buy' | 'sell';
  profit?: number;
  status: 'pending' | 'completed' | 'cancelled' | 'failed';
  tags?: string[];
  notes?: string;
  createTime: string;
  updateTime: string;
}

// 交易分析结果类型
export interface TradingAnalysis {
  id: string;
  userId: string;
  analysisType: 'performance' | 'risk' | 'behavior' | 'pattern' | 'correlation';
  timeframe: string;
  data: any;
  insights: string[];
  recommendations: string[];
  createTime: string;
}

// 交易报告类型
export interface TradingReport {
  id: string;
  userId: string;
  reportType: 'daily' | 'weekly' | 'monthly' | 'custom';
  startDate: string;
  endDate: string;
  summary: {
    totalTrades: number;
    totalProfit: number;
    winRate: number;
    averageReturn: number;
    maxDrawdown: number;
  };
  details: TradingData[];
  analysis: TradingAnalysis[];
  createTime: string;
}

// 交易设置类型
export interface TradingSettings {
  defaultTimeframe: string;
  riskLevel: 'low' | 'medium' | 'high';
  maxPositionSize: number;
  stopLossPercentage: number;
  takeProfitPercentage: number;
  autoTrade: boolean;
  notifications: {
    email: boolean;
    push: boolean;
    sms: boolean;
  };
}

// 交易API函数

/**
 * 获取交易数据列表
 */
export const getTradingData = (params?: {
  page?: number;
  limit?: number;
  symbol?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}) =>
  GET<{
    data: TradingData[];
    total: number;
    page: number;
    limit: number;
  }>('/api/trading/data', params);

/**
 * 创建交易数据
 */
export const createTradingData = (data: Omit<TradingData, 'id' | 'userId' | 'createTime' | 'updateTime'>) =>
  POST<{ data: TradingData }>('/api/trading/data', data, { showSuccess: true });

/**
 * 更新交易数据
 */
export const updateTradingData = (id: string, data: Partial<TradingData>) =>
  PUT<{ data: TradingData }>(`/api/trading/data/${id}`, data, { showSuccess: true });

/**
 * 删除交易数据
 */
export const deleteTradingData = (id: string) =>
  DELETE<{ message: string }>(`/api/trading/data/${id}`, { showSuccess: true });

/**
 * 批量导入交易数据
 */
export const importTradingData = (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  
  return POST<{ message: string; importedCount: number }>('/api/trading/import', formData, {
    showSuccess: true,
    headers: {
      // 不设置Content-Type，让浏览器自动设置multipart/form-data
    }
  });
};

/**
 * 导出交易数据
 */
export const exportTradingData = (params?: {
  format?: 'csv' | 'excel' | 'json';
  startDate?: string;
  endDate?: string;
  symbol?: string;
}) =>
  GET<{ downloadUrl: string }>('/api/trading/export', params);

/**
 * 获取交易统计
 */
export const getTradingStats = (params?: {
  timeframe?: string;
  startDate?: string;
  endDate?: string;
}) =>
  GET<{
    totalTrades: number;
    totalProfit: number;
    winRate: number;
    averageReturn: number;
    maxDrawdown: number;
    sharpeRatio: number;
    profitFactor: number;
    averageWin: number;
    averageLoss: number;
    largestWin: number;
    largestLoss: number;
    consecutiveWins: number;
    consecutiveLosses: number;
  }>('/api/trading/stats', params);

/**
 * 获取交易分析
 */
export const getTradingAnalysis = (params: {
  analysisType: 'performance' | 'risk' | 'behavior' | 'pattern' | 'correlation';
  timeframe: string;
  startDate?: string;
  endDate?: string;
}) =>
  POST<TradingAnalysis>('/api/trading/analysis', params);

/**
 * 生成交易报告
 */
export const generateTradingReport = (params: {
  reportType: 'daily' | 'weekly' | 'monthly' | 'custom';
  startDate: string;
  endDate: string;
  includeCharts?: boolean;
  includeRecommendations?: boolean;
}) =>
  POST<TradingReport>('/api/trading/report', params, { showSuccess: true });

/**
 * 获取交易报告列表
 */
export const getTradingReports = (params?: {
  page?: number;
  limit?: number;
  reportType?: string;
  startDate?: string;
  endDate?: string;
}) =>
  GET<{
    data: TradingReport[];
    total: number;
    page: number;
    limit: number;
  }>('/api/trading/reports', params);

/**
 * 获取交易报告详情
 */
export const getTradingReport = (id: string) =>
  GET<{ data: TradingReport }>(`/api/trading/reports/${id}`);

/**
 * 删除交易报告
 */
export const deleteTradingReport = (id: string) =>
  DELETE<{ message: string }>(`/api/trading/reports/${id}`, { showSuccess: true });

/**
 * 获取交易设置
 */
export const getTradingSettings = () =>
  GET<{ data: TradingSettings }>('/api/trading/settings');

/**
 * 更新交易设置
 */
export const updateTradingSettings = (data: Partial<TradingSettings>) =>
  PUT<{ data: TradingSettings }>('/api/trading/settings', data, { showSuccess: true });

/**
 * 获取交易标签
 */
export const getTradingTags = () =>
  GET<{ tags: string[] }>('/api/trading/tags');

/**
 * 添加交易标签
 */
export const addTradingTag = (tag: string) =>
  POST<{ message: string }>('/api/trading/tags', { tag }, { showSuccess: true });

/**
 * 删除交易标签
 */
export const deleteTradingTag = (tag: string) =>
  DELETE<{ message: string }>(`/api/trading/tags/${encodeURIComponent(tag)}`, { showSuccess: true });

/**
 * 获取交易符号列表
 */
export const getTradingSymbols = () =>
  GET<{ symbols: string[] }>('/api/trading/symbols');

/**
 * 添加交易符号
 */
export const addTradingSymbol = (symbol: string) =>
  POST<{ message: string }>('/api/trading/symbols', { symbol }, { showSuccess: true });

/**
 * 删除交易符号
 */
export const deleteTradingSymbol = (symbol: string) =>
  DELETE<{ message: string }>(`/api/trading/symbols/${encodeURIComponent(symbol)}`, { showSuccess: true });

/**
 * 获取交易提醒
 */
export const getTradingAlerts = (params?: {
  page?: number;
  limit?: number;
  status?: 'active' | 'triggered' | 'expired';
}) =>
  GET<{
    data: Array<{
      id: string;
      type: string;
      condition: string;
      value: number;
      status: string;
      createTime: string;
    }>;
    total: number;
    page: number;
    limit: number;
  }>('/api/trading/alerts', params);

/**
 * 创建交易提醒
 */
export const createTradingAlert = (data: {
  type: string;
  condition: string;
  value: number;
  symbol?: string;
}) =>
  POST<{ message: string }>('/api/trading/alerts', data, { showSuccess: true });

/**
 * 删除交易提醒
 */
export const deleteTradingAlert = (id: string) =>
  DELETE<{ message: string }>(`/api/trading/alerts/${id}`, { showSuccess: true });

/**
 * 获取交易日历
 */
export const getTradingCalendar = (params: {
  year: number;
  month: number;
}) =>
  GET<{
    calendar: Array<{
      date: string;
      trades: number;
      profit: number;
      isPositive: boolean;
    }>;
  }>('/api/trading/calendar', params);

/**
 * 获取交易仪表板数据
 */
export const getTradingDashboard = () =>
  GET<{
    overview: {
      totalTrades: number;
      totalProfit: number;
      winRate: number;
      averageReturn: number;
    };
    recentTrades: TradingData[];
    topPerformers: Array<{
      symbol: string;
      profit: number;
      trades: number;
    }>;
    monthlyChart: Array<{
      month: string;
      profit: number;
      trades: number;
    }>;
  }>('/api/trading/dashboard'); 

export interface YahooChartResponse {
  chart?: {
    result?: any[];
    error?: any;
  };
}

export async function fetchYahooChart(params: { symbol: string; range?: string; interval?: string; includePrePost?: boolean; events?: string; lang?: string; region?: string; }) {
  const search = new URLSearchParams();
  search.set('symbol', params.symbol);
  if (params.range) search.set('range', params.range);
  if (params.interval) search.set('interval', params.interval);
  if (typeof params.includePrePost !== 'undefined') search.set('includePrePost', String(params.includePrePost));
  if (params.events) search.set('events', params.events);
  if (params.lang) search.set('lang', params.lang);
  if (params.region) search.set('region', params.region);
  const res = await fetch(`/api/innox/yf/chart?${search.toString()}`);
  const json = await res.json();
  return json as { success: boolean; data?: YahooChartResponse; error?: string };
} 