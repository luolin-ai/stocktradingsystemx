#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

// 获取本地IP地址
function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  
  for (const interfaceName in interfaces) {
    const interfaceInfo = interfaces[interfaceName];
    for (const info of interfaceInfo) {
      // 只获取IPv4地址且非内部地址
      if (info.family === 'IPv4' && !info.internal) {
        addresses.push(info.address);
      }
    }
  }
  
  return addresses.length > 0 ? addresses : ['127.0.0.1'];
}

// 手动加载 .env.local 文件
function loadEnvFile() {
  const envPath = path.join(__dirname, '..', '.env.local');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const envLines = envContent.split('\n');
    
    envLines.forEach(line => {
      const trimmedLine = line.trim();
      if (trimmedLine && !trimmedLine.startsWith('#')) {
        const [key, ...valueParts] = trimmedLine.split('=');
        if (key && valueParts.length > 0) {
          const value = valueParts.join('=');
          process.env[key] = value;
        }
      }
    });
  }
}

// 加载环境变量
loadEnvFile();

const port = process.env.PORT || 3000;
const hostname = process.env.HOSTNAME || 'localhost';
const localIps = getLocalIpAddress();

console.log('🚀 启动 INNOX Trading System 开发服务器');
console.log(`📍 端口: ${port} (来自环境变量)`);
console.log(`🌐 本地地址: http://localhost:${port}`);

// 显示所有可用的网络IP地址
localIps.forEach((ip, index) => {
  console.log(`🌐 网络地址 ${index + 1}: http://${ip}:${port}`);
});

console.log('=====================================');

// 启动 Next.js 开发服务器
const nextDev = spawn('npx', ['next', 'dev', '-p', port.toString()], {
  stdio: 'inherit',
  shell: true,
  cwd: path.join(__dirname, '..'),
  env: {
    ...process.env,
    PORT: port.toString()
  }
});

nextDev.on('error', (error) => {
  console.error('❌ 启动失败:', error);
  process.exit(1);
});

nextDev.on('close', (code) => {
  console.log(`\n🔚 服务器已停止，退出码: ${code}`);
  process.exit(code);
});

// 处理进程信号
process.on('SIGINT', () => {
  console.log('\n🛑 收到中断信号，正在关闭服务器...');
  nextDev.kill('SIGINT');
});

process.on('SIGTERM', () => {
  console.log('\n🛑 收到终止信号，正在关闭服务器...');
  nextDev.kill('SIGTERM');
}); 