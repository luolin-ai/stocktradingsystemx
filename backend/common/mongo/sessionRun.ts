import { addLog } from '../system/log';
import { connectionMongo, type ClientSession } from './index';

const timeout = 60000;

// 事务级别的重试机制
const retryTransaction = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 1000
): Promise<T> => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      // 检查是否是分片集群相关的临时错误或事务错误
      const isShardingError = error.code === 13388 || // StaleConfig
                             error.code === 13389 || // StaleShardVersion
                             error.code === 13390 || // StaleEpoch
                             error.code === 251 || // NoSuchTransaction
                             error.message?.includes('sharding status') ||
                             error.message?.includes('StaleConfig') ||
                             error.message?.includes('TransientTransactionError') ||
                             error.message?.includes('Transaction') ||
                             error.message?.includes('has been aborted');

      if (isShardingError && attempt < maxRetries) {
        addLog.warn(`MongoDB事务临时错误，重试操作，尝试次数: ${attempt}`, {
          error: error.message,
          code: error.code,
          attempt,
          maxRetries
        });
        await new Promise(resolve => setTimeout(resolve, delay * attempt));
        continue;
      }
      
      // 如果不是分片错误或者已经达到最大重试次数，抛出错误
      throw error;
    }
  }
  throw new Error(`事务操作失败，已重试 ${maxRetries} 次`);
};

export const mongoSessionRun = async <T = unknown>(fn: (session: ClientSession) => Promise<T>) => {
  return await retryTransaction(async () => {
    const session = await connectionMongo.startSession();

    try {
      session.startTransaction({
        maxCommitTimeMS: timeout
      });
      const result = await fn(session);

      await session.commitTransaction();

      return result as T;
    } catch (error) {
      if (!session.transaction.isCommitted) {
        await session.abortTransaction();
      } else {
        addLog.warn('Un catch mongo session error', { error });
      }
      return Promise.reject(error);
    } finally {
      await session.endSession();
    }
  });
};
