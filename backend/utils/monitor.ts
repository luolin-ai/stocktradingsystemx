import fs from 'fs';
import path from 'path';
import { format } from 'date-fns';

// 日誌級別
export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

// 事件類型
export type EventType = 'error' | 'connection' | 'performance' | 'health' | 'auth' | 'payment' | 'admin' | 'user' | 'company';

// 日誌結構
export interface LogEvent {
  timestamp: string;
  level: LogLevel;
  type: EventType;
  message: string;
  data?: any;
}

// 確保日誌目錄存在
const ensureLogDir = () => {
  const logDir = path.join(process.cwd(), 'logs');
  if (!fs.existsSync(logDir)) {
    try {
      fs.mkdirSync(logDir, { recursive: true });
    } catch (err) {
      console.error('無法創建日誌目錄:', err);
    }
  }
  return logDir;
};

// 記錄監控事件
export const logMonitorEvent = (event: {
  type: EventType;
  level: LogLevel;
  message: string;
  data?: any;
}) => {
  const { type, level, message, data } = event;
  
  // 創建日誌條目
  const logEvent: LogEvent = {
    timestamp: new Date().toISOString(),
    level,
    type,
    message,
    data
  };
  
  // 控制台輸出
  const colorCodes = {
    info: '\x1b[32m', // 綠色
    warn: '\x1b[33m', // 黃色
    error: '\x1b[31m', // 紅色
    debug: '\x1b[36m', // 青色
  };
  const resetColor = '\x1b[0m';
  
  console.log(
    `${colorCodes[level]}[${logEvent.timestamp}] [${level.toUpperCase()}] [${type}] ${message}${resetColor}`,
    data ? `\n${JSON.stringify(data, null, 2)}` : ''
  );
  
  // 寫入日誌文件
  try {
    const logDir = ensureLogDir();
    const today = format(new Date(), 'yyyy-MM-dd');
    const logFile = path.join(logDir, `${today}-${type}.log`);
    
    const logLine = JSON.stringify(logEvent) + '\n';
    fs.appendFileSync(logFile, logLine);
  } catch (err) {
    console.error('寫入日誌文件失敗:', err);
  }
};

// 獲取系統健康狀態
export const getSystemHealth = () => {
  const memoryUsage = process.memoryUsage();
  const cpuUsage = process.cpuUsage();
  
  return {
    timestamp: new Date().toISOString(),
    memory: {
      rss: Math.round(memoryUsage.rss / 1024 / 1024), // MB
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
      external: Math.round(memoryUsage.external / 1024 / 1024), // MB
    },
    cpu: {
      user: cpuUsage.user,
      system: cpuUsage.system,
    },
    uptime: process.uptime(),
  };
};

// 監控性能指標
export const monitorPerformance = (operation: string, startTime: number) => {
  const endTime = Date.now();
  const duration = endTime - startTime;
  
  logMonitorEvent({
    type: 'performance',
    level: duration > 1000 ? 'warn' : 'info',
    message: `操作 ${operation} 耗時 ${duration}ms`,
    data: { operation, duration, startTime, endTime }
  });
  
  return duration;
};

// 記錄錯誤
export const logError = (error: Error, context: string, data?: any) => {
  logMonitorEvent({
    type: 'error',
    level: 'error',
    message: `${context}: ${error.message}`,
    data: {
      errorName: error.name,
      stack: error.stack,
      ...data
    }
  });
};

// 記錄身份驗證事件
export const logAuthEvent = (action: string, userId: string, success: boolean, details?: any) => {
  logMonitorEvent({
    type: 'auth',
    level: success ? 'info' : 'warn',
    message: `身份驗證 ${action} ${success ? '成功' : '失敗'} (用戶: ${userId})`,
    data: { userId, action, success, ...details }
  });
};

// 記錄支付事件
export const logPaymentEvent = (action: string, userId: string, amount: number, details?: any) => {
  logMonitorEvent({
    type: 'payment',
    level: 'info',
    message: `支付 ${action} (用戶: ${userId}, 金額: ${amount})`,
    data: { userId, action, amount, ...details }
  });
};

// 記錄管理員操作
export const logAdminAction = (adminId: string, action: string, targetId?: string, details?: any) => {
  logMonitorEvent({
    type: 'admin',
    level: 'info',
    message: `管理員 ${adminId} 執行 ${action}${targetId ? ` 於對象 ${targetId}` : ''}`,
    data: { adminId, action, targetId, ...details }
  });
};

// 記錄用戶活動
export const logUserActivity = (userId: string, action: string, details?: any) => {
  logMonitorEvent({
    type: 'user',
    level: 'info',
    message: `用戶 ${userId} ${action}`,
    data: { userId, action, ...details }
  });
};

// 記錄公司相關事件
export const logCompanyEvent = (companyId: string, action: string, adminId?: string, details?: any) => {
  logMonitorEvent({
    type: 'company',
    level: 'info',
    message: `公司 ${companyId} ${action}${adminId ? ` (管理員: ${adminId})` : ''}`,
    data: { companyId, action, adminId, ...details }
  });
}; 