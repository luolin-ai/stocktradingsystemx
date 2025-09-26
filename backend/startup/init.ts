import { connectDB, getDBStatus } from '../common/database';
import DatabaseInitializer from '../scripts/init-database';
import { logMonitorEvent } from '../utils/monitor';
import { initializeLLMTools } from '../ai/LLM';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

let tiktokenInited = false;
async function ensureLocalTiktoken() {
  if (tiktokenInited) return;
  try {
    // 仅在 Node 环境加载，避免类型检查问题
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('js-tiktoken/node');
    const wasmPath = process.env.TIKTOKEN_WASM_PATH || path.join(process.cwd(), 'node_modules', 'js-tiktoken', 'wasm', 'tiktoken_bg.wasm');
    const wasm = await fs.readFile(wasmPath);
    await mod.init(wasm as any);
    tiktokenInited = true;
  } catch {
    // 若本地不可用，静默跳过
  }
}

// 过滤噪声日志：LangChain 的 token 计数警告
function silenceNoisyTokenWarns() {
  try {
    const orig = console.warn;
    console.warn = (...args: any[]) => {
      try {
        const s = args?.[0] ? String(args[0]) : '';
        if (s.includes('Failed to calculate number of tokens, falling back to approximate count')) return;
      } catch {}
      return (orig as any)(...args);
    };
  } catch {}
}

// 启动配置
interface StartupConfig {
  initDatabase: boolean;
  startMonitoring: boolean;
  validateConnections: boolean;
  timeout: number;
  initAiToolsDir?: string; // AI 工具目录
}

// 默认配置
const defaultConfig: StartupConfig = {
  initDatabase: true,
  startMonitoring: true,
  validateConnections: true,
  timeout: 30000,
  initAiToolsDir: undefined,
};

// 应用启动器类
export class AppStartup {
  private config: StartupConfig;
  private isInitialized: boolean = false;

  constructor(config: Partial<StartupConfig> = {}) {
    this.config = { ...defaultConfig, ...config };
  }

  // 初始化应用
  async initialize(): Promise<void> {
    try {
      console.log('🚀 INNOX Trading System - 应用启动初始化');
      console.log('==========================================');

      // 记录启动事件
      logMonitorEvent({
        type: 'connection',
        level: 'info',
        message: '应用启动开始'
      });

      // 1. 连接数据库
      await this.connectDatabase();

      // 2. 初始化数据库结构
      if (this.config.initDatabase) {
        await this.initializeDatabase();
      }

      // 3. 验证连接
      if (this.config.validateConnections) {
        await this.validateConnections();
      }

      // 3.4 初始化本地 tiktoken（避免远程 token 计算 ECONNRESET）
      try { await ensureLocalTiktoken(); console.log('✅ Tiktoken 本地初始化完成'); } catch { console.warn('⚠️ Tiktoken 本地初始化失败（将使用近似计数）'); }
      // 3.45 静音噪声 token 计数告警
      silenceNoisyTokenWarns();

      // 3.5 初始化 AI 工具目录
      try {
        await initializeLLMTools(this.config.initAiToolsDir);
        console.log('✅ AI 工具已初始化');
      } catch (e) {
        console.warn('⚠️ AI 工具初始化失败（不会阻止启动）', e);
      }

      // 4. 启动监控
      if (this.config.startMonitoring) {
        // 可在此扩展具体监控逻辑或定时任务
        logMonitorEvent({ type: 'health', level: 'info', message: '监控标记已启用' });
      }

      this.isInitialized = true;

      console.log('✅ 应用启动初始化完成');
      logMonitorEvent({
        type: 'connection',
        level: 'info',
        message: '应用启动完成'
      });

    } catch (error) {
      console.error('❌ 应用启动初始化失败:', error);
      logMonitorEvent({
        type: 'error',
        level: 'error',
        message: '应用启动失败',
        data: { error: error instanceof Error ? error.message : '未知错误' }
      });
      throw error;
    }
  }

  // 连接数据库
  private async connectDatabase(): Promise<void> {
    console.log('🔄 连接数据库...');
    
    const startTime = Date.now();
    
    try {
      await connectDB();
      const connectionTime = Date.now() - startTime;
      
      console.log(`✅ 数据库连接成功 (${connectionTime}ms)`);
      
      logMonitorEvent({
        type: 'connection',
        level: 'info',
        message: '数据库连接成功',
        data: { connectionTime }
      });
      
    } catch (error) {
      console.error('❌ 数据库连接失败:', error);
      throw error;
    }
  }

  // 初始化数据库结构
  private async initializeDatabase(): Promise<void> {
    console.log('📊 初始化数据库结构...');
    
    try {
      const initializer = new DatabaseInitializer({
        createIndexes: true,
        createCollections: true,
        seedData: true
      });
      
      await initializer.initialize();
      
      const isValid = await initializer.validate();
      if (isValid) {
        console.log('✅ 数据库结构初始化成功');
        logMonitorEvent({
          type: 'health',
          level: 'info',
          message: '数据库结构初始化成功'
        });
      } else {
        console.warn('⚠️ 数据库结构初始化完成，但验证失败');
        logMonitorEvent({
          type: 'health',
          level: 'warn',
          message: '数据库结构验证失败'
        });
      }
      
    } catch (error) {
      console.error('❌ 数据库结构初始化失败:', error);
      throw error;
    }
  }

  // 验证连接
  private async validateConnections(): Promise<void> {
    console.log('🔍 验证系统连接...');
    
    try {
      // 验证数据库连接
      const dbStatus = getDBStatus();
      if (!dbStatus.isConnected) {
        throw new Error('数据库连接验证失败');
      }
      
      console.log('✅ 数据库连接验证通过');
      
      // 这里可以添加其他连接验证（如邮件服务、AI服务等）
      
      logMonitorEvent({
        type: 'health',
        level: 'info',
        message: '系统连接验证通过'
      });
      
    } catch (error) {
      console.error('❌ 连接验证失败:', error);
      throw error;
    }
  }

  // 获取初始化状态
  getInitializationStatus(): { isInitialized: boolean; config: StartupConfig } {
    return {
      isInitialized: this.isInitialized,
      config: this.config
    };
  }

  // 健康检查
  async healthCheck(): Promise<boolean> {
    try {
      const dbStatus = getDBStatus();
      return dbStatus.isConnected;
    } catch (error) {
      return false;
    }
  }
}

// 创建全局启动器实例
export const appStartup = new AppStartup();

// 便捷函数
export const initializeApp = async (config?: Partial<StartupConfig>) => {
  await ensureLocalTiktoken();
  const startup = new AppStartup(config);
  return startup.initialize();
};

// 导出类型
export type { StartupConfig }; 