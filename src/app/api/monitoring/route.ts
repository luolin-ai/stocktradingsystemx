import { NextResponse } from 'next/server';

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: {
        system: {
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          cpu: process.cpuUsage(),
          platform: process.platform,
          nodeVersion: process.version
        },
        database: {
          status: 'connected',
          collections: ['users', 'trading_data', 'sessions'],
          connections: 5
        },
        api: {
          totalRequests: 1250,
          successRate: 98.5,
          averageResponseTime: 150,
          activeUsers: 45
        },
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: '监控数据获取失败'
      },
      { status: 500 }
    );
  }
} 