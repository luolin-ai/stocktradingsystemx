import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const envVars = {
      MONGODB_URI: process.env.MONGODB_URI ? '已配置' : '未配置',
      JWT_SECRET: process.env.JWT_SECRET ? '已配置' : '未配置',
      NODE_ENV: process.env.NODE_ENV || 'development',
      // 不显示实际的 URI 值，只显示是否配置
    };

    console.log('🔍 环境变量检查:', envVars);
    
    return NextResponse.json({
      success: true,
      message: '环境变量检查完成',
      data: {
        envVars,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('❌ 环境变量检查失败:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '环境变量检查失败',
      data: {
        timestamp: new Date().toISOString()
      }
    }, { status: 500 });
  }
} 