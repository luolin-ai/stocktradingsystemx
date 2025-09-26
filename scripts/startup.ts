#!/usr/bin/env node

import { initializeApp } from '../backend/startup/init';
import { verifyEmailConfig } from '../backend/config/mail';
import { logMonitorEvent } from '../backend/utils/monitor';

async function main() {
  try {
    console.log('🚀 INNOX Trading System - 系统启动');
    console.log('=====================================');

    // 1. 初始化应用
    console.log('\n📊 初始化应用...');
    await initializeApp({
      initDatabase: true,
      startMonitoring: true,
      validateConnections: true,
      timeout: 30000
    });

    // 2. 验证邮件配置
    console.log('\n📧 验证邮件配置...');
    const emailConfigValid = await verifyEmailConfig();
    if (emailConfigValid) {
      console.log('✅ 邮件配置验证成功');
    } else {
      console.warn('⚠️ 邮件配置验证失败，邮件功能可能不可用');
    }

    // 3. 记录启动事件
    logMonitorEvent({
      type: 'connection',
      level: 'info',
      message: '系统启动完成'
    });

    console.log('\n✅ 系统启动完成！');
    console.log('📋 可用的 API 端点：');
    console.log('   POST /api/auth/register - 用户注册');
    console.log('   POST /api/auth/login - 用户登录');
    console.log('   POST /api/auth/verify-email - 邮箱验证');
    console.log('   POST /api/auth/forgot-password - 忘记密码');
    console.log('   POST /api/auth/reset-password - 重置密码');
    console.log('   POST /api/auth/logout - 用户登出');
    console.log('   GET  /api/auth/profile - 获取用户资料');
    console.log('   PUT  /api/auth/profile - 更新用户资料');
    console.log('   GET  /api/health - 系统健康检查');
    console.log('   GET  /api/monitoring - 监控数据');

    console.log('\n🌐 访问地址：http://localhost:3005');
    console.log('📚 文档地址：http://localhost:3005/docs');

  } catch (error) {
    console.error('\n❌ 系统启动失败:', error);
    
    logMonitorEvent({
      type: 'error',
      level: 'error',
      message: '系统启动失败',
      data: { error: error instanceof Error ? error.message : '未知错误' }
    });

    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

export { main as startup }; 