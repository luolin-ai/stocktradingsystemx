import { NextRequest, NextResponse } from 'next/server';
import { stockDataService } from '../../../../../../backend/services/StockDataService';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ticker = searchParams.get('ticker') || 'AAPL';
    const limit = parseInt(searchParams.get('limit') || '10');

    // 获取可用股票列表
    const availableStocks = await stockDataService.getAvailableStocks();
    
    // 获取指定股票的指标
    const stockMetrics = await stockDataService.calculateStockMetrics(ticker);
    
    // 获取前N只股票的指标作为示例
    const sampleStocks = availableStocks.slice(0, limit);
    const sampleMetrics = [];
    
    for (const stockTicker of sampleStocks) {
      try {
        const metrics = await stockDataService.calculateStockMetrics(stockTicker);
        if (metrics) {
          sampleMetrics.push(metrics);
        }
      } catch (error) {
        console.error(`Error processing ${stockTicker}:`, error);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        availableStocks: availableStocks.length,
        sampleStocks: sampleMetrics.length,
        ticker,
        stockMetrics,
        sampleMetrics: sampleMetrics.slice(0, 5), // 只返回前5只作为示例
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Test data error:', error);
    return NextResponse.json(
      { 
        error: '测试数据获取失败',
        message: error instanceof Error ? error.message : '未知错误'
      },
      { status: 500 }
    );
  }
} 