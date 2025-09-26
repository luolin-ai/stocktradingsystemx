import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '../../../../../backend/auth/verify';

export async function GET(req: NextRequest) {
  try {
    // 会话鉴权（未登录将抛出 Unauthorized）
    const userId = await requireUserId(req);

    // 模拟仪表板数据（可按需替换为基于 userId 的真实查询）
    const dashboardData = {
      overview: {
        totalTrades: 156,
        totalProfit: 2847.50,
        winRate: 0.68,
        averageReturn: 2.3
      },
      recentTrades: [
        { id: '1', symbol: 'AAPL', date: '2024-01-15', time: '14:30', side: 'buy', profit: 125.50, status: 'completed' },
        { id: '2', symbol: 'TSLA', date: '2024-01-15', time: '13:45', side: 'sell', profit: -45.20, status: 'completed' },
        { id: '3', symbol: 'GOOGL', date: '2024-01-15', time: '12:15', side: 'buy', profit: 89.75, status: 'completed' },
        { id: '4', symbol: 'MSFT', date: '2024-01-14', time: '16:20', side: 'sell', profit: 234.10, status: 'completed' },
        { id: '5', symbol: 'AMZN', date: '2024-01-14', time: '15:30', side: 'buy', profit: 67.80, status: 'completed' }
      ],
      topPerformers: [
        { symbol: 'AAPL', profit: 1250.50, trades: 25 },
        { symbol: 'MSFT', profit: 890.25, trades: 18 },
        { symbol: 'GOOGL', profit: 675.40, trades: 15 },
        { symbol: 'TSLA', profit: 445.80, trades: 12 },
        { symbol: 'AMZN', profit: 320.60, trades: 10 }
      ],
      monthlyChart: [
        { month: '2024-01', profit: 2847.50, trades: 156 },
        { month: '2023-12', profit: 2156.30, trades: 142 },
        { month: '2023-11', profit: 1890.45, trades: 128 },
        { month: '2023-10', profit: 1654.20, trades: 115 },
        { month: '2023-09', profit: 1432.80, trades: 98 },
        { month: '2023-08', profit: 1256.90, trades: 87 }
      ]
    };

    return NextResponse.json({ success: true, data: dashboardData });
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (/Unauthorized/.test(msg)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    console.error('获取仪表板数据失败:', error);
    return NextResponse.json({ success: false, error: '获取仪表板数据失败' }, { status: 500 });
  }
} 