import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '../../../../backend/common/database';

export async function GET(req: NextRequest) {
  try {
    console.log('🔄 正在测试数据库连接...');
    
    // 连接数据库
    await connectDB();
    
    console.log('✅ 数据库连接成功');
    
    return NextResponse.json({
      success: true,
      message: '数据库连接成功',
      data: {
        timestamp: new Date().toISOString(),
        status: 'connected'
      }
    });

  } catch (error) {
    console.error('❌ 数据库连接失败:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '数据库连接失败',
      data: {
        timestamp: new Date().toISOString(),
        status: 'error'
      }
    }, { status: 500 });
  }
} 