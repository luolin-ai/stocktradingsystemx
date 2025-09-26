import mongoose, { type ClientSession } from 'mongoose';

interface DatabaseConfig {
  uri: string;
  options: {
    maxPoolSize: number;
    serverSelectionTimeoutMS: number;
    socketTimeoutMS: number;
  };
}

interface ConnectionStatus {
  isConnected: boolean;
  isConnecting: boolean;
  lastConnected: Date | null;
  error: string | null;
}

class DatabaseManager {
  private static instance: DatabaseManager;
  private mongooseConnection: typeof mongoose | null = null;
  private status: ConnectionStatus = {
    isConnected: false,
    isConnecting: false,
    lastConnected: null,
    error: null
  };
  private config: DatabaseConfig;
  private connectionPromise: Promise<void> | null = null;
  private listenersInitialized = false;

  private constructor() {
    this.config = {
      uri: process.env.MONGODB_URI || '',
      options: {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000
      }
    };
    const uriParts = this.config.uri.split('@');
    const safeUri = uriParts.length > 1 ? `mongodb://${uriParts[1]}` : '';
    console.log('📊 数据库配置:', { uri: safeUri, options: this.config.options });
  }

  public static getInstance(): DatabaseManager {
    if (!DatabaseManager.instance) {
      DatabaseManager.instance = new DatabaseManager();
    }
    return DatabaseManager.instance;
  }

  public getStatus(): ConnectionStatus {
    return { ...this.status };
  }

  public getConfig(): DatabaseConfig {
    return { ...this.config };
  }

  public updateConfig(newConfig: Partial<DatabaseConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public async connect(): Promise<void> {
    if (this.status.isConnected) {
      console.log('✅ 数据库已连接');
      return;
    }
    if (this.status.isConnecting && this.connectionPromise) {
      console.log('⏳ 数据库连接中，等待完成...');
      return this.connectionPromise;
    }

    this.status.isConnecting = true;
    this.status.error = null;

    this.connectionPromise = (async () => {
      try {
        console.log('🔄 正在连接数据库...');
        console.log('⏱️ 连接超时设置为:', this.config.options.serverSelectionTimeoutMS, 'ms');

        // 直接连接（不再做临时连接+断开自检，避免触发重复事件与日志）
        this.mongooseConnection = await mongoose.connect(this.config.uri, this.config.options as any);

        this.status.isConnected = true;
        this.status.isConnecting = false;
        this.status.lastConnected = new Date();
        this.status.error = null;

        console.log('✅ 数据库连接成功');
        console.log(`📊 数据库名称: ${mongoose.connection.name}`);
        console.log(`📊 数据库主机: ${mongoose.connection.host}`);
        console.log(`📊 数据库端口: ${mongoose.connection.port}`);

        this.setupEventListeners();
      } catch (error) {
        this.status.isConnected = false;
        this.status.isConnecting = false;
        this.status.error = error instanceof Error ? error.message : '未知错误';
        console.error('❌ 数据库连接失败:', error);
        console.error('⚠️ 请检查:');
        console.error('  1. MongoDB 服务是否运行');
        console.error('  2. 连接字符串是否正确');
        console.error('  3. 网络连接是否正常');
        console.error('  4. 防火墙设置是否允许连接');
        // 简单退避后重连一次（可按需调整）
        console.log('🔄 将在5秒后尝试重新连接...');
        setTimeout(() => {
          console.log('🔄 正在尝试重新连接...');
          this.connectionPromise = null;
          this.connect()
            .then(() => console.log('✅ 重新连接成功'))
            .catch(() => console.error('❌ 重新连接失败'));
        }, 5000);
        throw error;
      }
    })();

    return this.connectionPromise;
  }

  public async disconnect(): Promise<void> {
    try {
      console.log('🔄 正在断开数据库连接...');
      if (this.mongooseConnection) {
        await mongoose.disconnect();
      }
      this.status.isConnected = false;
      this.status.isConnecting = false;
      this.status.error = null;
      console.log('✅ 数据库连接已断开');
    } catch (error) {
      console.error('❌ 断开数据库连接失败:', error);
      throw error;
    }
  }

  public getMongooseConnection(): typeof mongoose {
    if (!this.status.isConnected) {
      throw new Error('数据库未连接');
    }
    return this.mongooseConnection!;
  }

  public async healthCheck(): Promise<boolean> {
    try {
      if (!this.status.isConnected) return false;
      await mongoose.connection.db.admin().ping();
      return true;
    } catch (error) {
      console.error('❌ 数据库健康检查失败:', error);
      return false;
    }
  }

  private setupEventListeners(): void {
    if (this.listenersInitialized) return;
    // 先移除历史监听，防止重复回调
    mongoose.connection.removeAllListeners('connected');
    mongoose.connection.removeAllListeners('error');
    mongoose.connection.removeAllListeners('disconnected');

    mongoose.connection.on('connected', () => {
      console.log('✅ Mongoose 连接成功');
      this.status.isConnected = true;
      this.status.lastConnected = new Date();
    });

    mongoose.connection.on('error', (error) => {
      console.error('❌ Mongoose 连接错误:', error);
      this.status.isConnected = false;
      this.status.error = (error as any)?.message || String(error);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ Mongoose 连接断开');
      this.status.isConnected = false;
    });

    this.listenersInitialized = true;
  }

  public async executeTransaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    if (!this.status.isConnected) {
      throw new Error('数据库未连接');
    }
    const session = await mongoose.startSession();
    try {
      session.startTransaction();
      const result = await operation(session);
      await session.commitTransaction();
      return result;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  public async bulkOperation<T>(operations: Array<() => Promise<T>>): Promise<T[]> {
    if (!this.status.isConnected) {
      throw new Error('数据库未连接');
    }
    const session = await mongoose.startSession();
    try {
      session.startTransaction();
      const results = await Promise.all(operations.map(op => op()));
      await session.commitTransaction();
      return results;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  public async getDatabaseStats(): Promise<any> {
    if (!this.status.isConnected) {
      throw new Error('数据库未连接');
    }
    try {
      const stats = await mongoose.connection.db.stats();
      return {
        collections: stats.collections,
        dataSize: stats.dataSize,
        storageSize: stats.storageSize,
        indexes: stats.indexes,
        indexSize: stats.indexSize
      };
    } catch (error) {
      console.error('❌ 获取数据库统计信息失败:', error);
      throw error;
    }
  }

  public async cleanup(): Promise<void> {
    try {
      await this.disconnect();
    } catch (error) {
      console.error('❌ 清理数据库资源失败:', error);
    }
  }
}

// 全局缓存实例，避免开发热重载导致的多实例/重复初始化
declare global {
  // eslint-disable-next-line no-var
  var __databaseManager__: DatabaseManager | undefined;
}

const globalRef = globalThis as any;
const databaseManager: DatabaseManager = globalRef.__databaseManager__ || DatabaseManager.getInstance();
globalRef.__databaseManager__ = databaseManager;

export const connectDB = () => databaseManager.connect();
export const disconnectDB = () => databaseManager.disconnect();
export const getDBStatus = () => databaseManager.getStatus();
export const getMongooseConnection = () => {
  try {
    return databaseManager.getMongooseConnection();
  } catch (e) {
    return (mongoose as any);
  }
};
export const healthCheck = () => databaseManager.healthCheck();
export const executeTransaction = <T>(operation: (session: ClientSession) => Promise<T>) => databaseManager.executeTransaction(operation);
export const bulkOperation = <T>(operations: Array<() => Promise<T>>) => databaseManager.bulkOperation(operations);
export const getDatabaseStats = () => databaseManager.getDatabaseStats();

export default databaseManager; 