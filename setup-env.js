const fs = require('fs');
const path = require('path');

// 环境变量配置内容
const envContent = `# ===========================================
# INNOX Trading System - 环境变量配置
# ===========================================

# 数据库配置
MONGODB_URI=mongodb://localhost:27017/innox_trading

# JWT 配置
JWT_SECRET=innox-trading-super-secret-jwt-key-2024-change-this-in-production

# 邮件配置
MY_MAIL=3535427353@qq.com
MAIL_CODE=wyraqplsvummcjbf
SMTP_HOST=smtp.qq.com
SMTP_PORT=465
SMTP_SECURE=true

# OpenAI 配置
OPENAI_API_KEY=your-openai-api-key-here

# 应用配置
NEXT_PUBLIC_APP_URL=http://localhost:3005
NEXT_PUBLIC_APP_NAME=INNOX Trading System

# MongoDB Vector Store 配置
MONGODB_COLLECTION=trading_analysis
MONGODB_INDEX_NAME=default

# 开发环境配置
NODE_ENV=development
NEXT_PUBLIC_NODE_ENV=development

# 端口配置
PORT=3005

# 日志配置
LOG_LEVEL=debug

# 安全配置
CORS_ORIGIN=http://localhost:3005
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# 邮件模板配置
EMAIL_FROM_NAME=INNOX Trading
EMAIL_FROM_ADDRESS=3535427353@qq.com

# AI 分析配置
AI_MODEL_NAME=gpt-3.5-turbo
AI_TEMPERATURE=0.7
AI_MAX_TOKENS=2000

# 文件上传配置
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=csv,txt

# 缓存配置
CACHE_TTL=3600
REDIS_URL=redis://localhost:6379

# 监控配置
ENABLE_MONITORING=true
SENTRY_DSN=your-sentry-dsn-here

# 测试配置
TEST_MODE=false
TEST_EMAIL=test@example.com
`;

// 创建 .env.local 文件
function createEnvFile() {
  const envPath = path.join(__dirname, '.env.local');
  
  try {
    // 检查文件是否已存在
    if (fs.existsSync(envPath)) {
      console.log('⚠️  .env.local 文件已存在，跳过创建');
      return;
    }
    
    // 创建文件
    fs.writeFileSync(envPath, envContent, 'utf8');
    console.log('✅ .env.local 文件创建成功！');
    console.log('📝 请根据您的实际配置修改以下变量：');
    console.log('   - OPENAI_API_KEY: 您的 OpenAI API Key');
    console.log('   - MONGODB_URI: 您的 MongoDB 连接字符串');
    console.log('   - JWT_SECRET: 生产环境请修改为更安全的密钥');
    
  } catch (error) {
    console.error('❌ 创建 .env.local 文件失败:', error.message);
  }
}

// 检查必要的依赖
function checkDependencies() {
  const packageJson = require('./package.json');
  const requiredDeps = [
    'mongoose',
    'nodemailer',
    'bcryptjs',
    'jsonwebtoken',
    'langchain',
    '@langchain/openai',
    '@langchain/mongodb'
  ];
  
  const missingDeps = requiredDeps.filter(dep => {
    return !packageJson.dependencies[dep] && !packageJson.devDependencies[dep];
  });
  
  if (missingDeps.length > 0) {
    console.log('⚠️  缺少以下依赖包：');
    missingDeps.forEach(dep => console.log(`   - ${dep}`));
    console.log('\n请运行以下命令安装：');
    console.log(`npm install ${missingDeps.join(' ')}`);
  } else {
    console.log('✅ 所有必要的依赖包已安装');
  }
}

// 主函数
function main() {
  console.log('🚀 INNOX Trading System - 环境配置');
  console.log('=====================================\n');
  
  // 检查依赖
  checkDependencies();
  console.log('');
  
  // 创建环境变量文件
  createEnvFile();
  console.log('');
  
  console.log('📋 下一步操作：');
  console.log('1. 修改 .env.local 文件中的配置');
  console.log('2. 启动 MongoDB 数据库');
  console.log('3. 运行 npm run dev 启动开发服务器');
  console.log('4. 访问 http://localhost:3005 查看应用');
  
  console.log('\n🎉 环境配置完成！');
}

// 运行脚本
if (require.main === module) {
  main();
}

module.exports = { createEnvFile, checkDependencies }; 