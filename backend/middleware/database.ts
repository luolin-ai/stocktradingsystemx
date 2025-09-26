import { NextRequest, NextResponse } from 'next/server';
import databaseManager, { connectDB, getDBStatus } from '../common/database';
import DatabaseInitializer from '../scripts/init-database';

// 数据库中间件类型
export interface DatabaseMiddlewareOptions {
	autoConnect?: boolean;
	requireConnection?: boolean;
	timeout?: number;
}

// 默认配置
const defaultOptions: DatabaseMiddlewareOptions = {
	autoConnect: true,
	requireConnection: true,
	timeout: 10000 // 10秒超时
};

// 全局一次性初始化标记与互斥 Promise（跨热重载持久化）
declare global {
	// eslint-disable-next-line no-var
	var __dbInitRun__: boolean | undefined;
	// eslint-disable-next-line no-var
	var __dbInitPromise__: Promise<void> | undefined;
}

const globalRef = globalThis as any;

// 数据库中间件
export function withDatabase(options: DatabaseMiddlewareOptions = {}) {
	const config = { ...defaultOptions, ...options };

	return function <T extends any[]>(
		handler: (req: NextRequest, ...args: T) => Promise<NextResponse>
	) {
		return async (req: NextRequest, ...args: T): Promise<NextResponse> => {
			try {
				// 检查数据库连接状态
				const status = getDBStatus();
				
				// 如果需要自动连接且当前未连接
				if (config.autoConnect && !status.isConnected && !status.isConnecting) {
					console.log('🔄 数据库中间件: 自动连接数据库...');
					
					// 设置超时
					const timeoutPromise = new Promise((_, reject) => {
						setTimeout(() => reject(new Error('数据库连接超时')), config.timeout);
					});
					
					// 连接数据库
					await Promise.race([
						connectDB(),
						timeoutPromise
					]);
				}
				
				// 如果需要强制连接检查
				if (config.requireConnection) {
					const currentStatus = getDBStatus();
					if (!currentStatus.isConnected) {
						return NextResponse.json(
							{ 
								success: false, 
								error: '数据库连接失败',
								details: currentStatus.error 
							},
							{ status: 503 }
						);
					}
				}
				
				// 连接成功后，进行一次性数据库初始化（创建索引/集合并确保默认管理员存在）
				if (process.env.AUTO_INIT_DB !== 'false') {
					if (!globalRef.__dbInitRun__) {
						if (!globalRef.__dbInitPromise__) {
							globalRef.__dbInitPromise__ = (async () => {
								try {
									console.log('📊 正在执行一次性数据库初始化（确保默认管理员存在）...');
									const initializer = new DatabaseInitializer({
										createIndexes: true,
										createCollections: true,
										seedData: true
									});
									await initializer.initialize();
									globalRef.__dbInitRun__ = true;
									console.log('✅ 数据库初始化完成');
								} catch (e) {
									console.warn('⚠️ 一次性数据库初始化失败（不会阻止请求处理）:', e instanceof Error ? e.message : e);
								} finally {
									globalRef.__dbInitPromise__ = undefined;
								}
							})();
						}
						// 等待首次初始化完成（并发时只会有一个执行）
						await globalRef.__dbInitPromise__;
					}
				}
				
				// 执行原始处理器
				return await handler(req, ...args);
				
			} catch (error) {
				console.error('❌ 数据库中间件错误:', error);
				
				return NextResponse.json(
					{ 
						success: false, 
						error: '数据库操作失败',
						details: error instanceof Error ? error.message : '未知错误'
					},
					{ status: 500 }
				);
			}
		}
	};
}

// 数据库健康检查中间件
export function withHealthCheck() {
	return function <T extends any[]>(
		handler: (req: NextRequest, ...args: T) => Promise<NextResponse>
	) {
		return async (req: NextRequest, ...args: T): Promise<NextResponse> => {
			try {
				const status = getDBStatus();
				
				if (!status.isConnected) {
					return NextResponse.json(
						{ 
							success: false, 
							error: '数据库未连接',
							status: status
						},
						{ status: 503 }
					);
				}
				
				// 执行健康检查
				const isHealthy = await databaseManager.healthCheck();
				
				if (!isHealthy) {
					return NextResponse.json(
						{ 
							success: false, 
							error: '数据库健康检查失败',
							status: status
						},
						{ status: 503 }
					);
				}
				
				return await handler(req, ...args);
				
			} catch (error) {
				console.error('❌ 健康检查中间件错误:', error);
				
				return NextResponse.json(
					{ 
						success: false, 
						error: '健康检查失败',
						details: error instanceof Error ? error.message : '未知错误'
					},
					{ status: 500 }
				);
			}
		};
	};
}

// 数据库事务中间件
export function withTransaction() {
	return function <T extends any[]>(
		handler: (req: NextRequest, ...args: T) => Promise<NextResponse>
	) {
		return async (req: NextRequest, ...args: T): Promise<NextResponse> => {
			try {
				const status = getDBStatus();
				
				if (!status.isConnected) {
					return NextResponse.json(
						{ 
							success: false, 
							error: '数据库未连接，无法执行事务'
						},
						{ status: 503 }
					);
				}
				
				// 在事务中执行处理器
				const result = await databaseManager.executeTransaction(async (session) => {
					// 创建一个新的请求对象，添加 session 信息
					const reqWithSession = {
						...req,
						dbSession: session
					} as NextRequest & { dbSession: any };
					
					return await handler(reqWithSession, ...args);
				});
				
				return result;
				
			} catch (error) {
				console.error('❌ 事务中间件错误:', error);
				
				return NextResponse.json(
					{ 
						success: false, 
						error: '事务执行失败',
						details: error instanceof Error ? error.message : '未知错误'
					},
					{ status: 500 }
				);
			}
		};
	};
}

// 数据库连接状态中间件
export function withConnectionStatus() {
	return function <T extends any[]>(
		handler: (req: NextRequest, ...args: T) => Promise<NextResponse>
	) {
		return async (req: NextRequest, ...args: T): Promise<NextResponse> => {
			try {
				const status = getDBStatus();
				
				// 将连接状态添加到响应头中
				const response = await handler(req, ...args);
				
				response.headers.set('X-DB-Connected', status.isConnected.toString());
				response.headers.set('X-DB-Last-Connected', status.lastConnected?.toISOString() || '');
				response.headers.set('X-DB-Error', status.error || '');
				
				return response;
				
			} catch (error) {
				console.error('❌ 连接状态中间件错误:', error);
				
				return NextResponse.json(
					{ 
						success: false, 
						error: '获取连接状态失败',
						details: error instanceof Error ? error.message : '未知错误'
					},
					{ status: 500 }
				);
			}
		};
	};
}

// 组合中间件
export function combineDatabaseMiddleware(...middlewares: Array<(handler: any) => any>) {
	return (handler: any) => middlewares.reduceRight((acc, mw) => mw(acc), handler);
}

export const withDatabaseAndHealthCheck = combineDatabaseMiddleware(withDatabase(),);

export const withDatabaseAndTransaction = combineDatabaseMiddleware(
	withDatabase(),
	withTransaction()
);

export const withFullDatabaseSupport = combineDatabaseMiddleware(
	withDatabase(),
	withHealthCheck(),
	withConnectionStatus()
); 