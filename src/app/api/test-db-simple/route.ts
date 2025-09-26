import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';

export async function GET(req: NextRequest) {
  try {
    console.log('🔄 测试数据库连接...');
    
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      return NextResponse.json({ 
        success: false, 
        error: 'MONGODB_URI 未配置' 
      }, { status: 500 });
    }

    console.log('📊 数据库 URI:', uri);
    
    // 简化的连接选项
    const options = {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000
    };

    // 连接数据库
    await mongoose.connect(uri, options);
    
    console.log('✅ 数据库连接成功');
    
    // 检查连接状态
    const isConnected = mongoose.connection.readyState === 1;
    
    if (isConnected) {
      return NextResponse.json({
        success: true,
        message: '数据库连接成功',
        data: {
          readyState: mongoose.connection.readyState,
          host: mongoose.connection.host,
          port: mongoose.connection.port,
          name: mongoose.connection.name
        }
      });
    } else {
      return NextResponse.json({
        success: false,
        error: '数据库连接失败',
        data: {
          readyState: mongoose.connection.readyState
        }
      }, { status: 503 });
    }

  } catch (error) {
    console.error('❌ 数据库连接错误:', error);
    
    return NextResponse.json({
      success: false,
      error: '数据库连接失败',
      details: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
} 