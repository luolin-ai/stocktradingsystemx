import { Collection, Db, Filter, UpdateFilter, FindOneAndUpdateOptions } from 'mongodb';
import { getMongooseConnection, executeTransaction, bulkOperation } from '../common/database';
import mongoose from 'mongoose';

// 数据库操作结果类型
export interface DatabaseResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  count?: number;
}

// 分页参数类型
export interface PaginationParams {
  page: number;
  limit: number;
  sort?: Record<string, 1 | -1>;
}

// 分页结果类型
export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// 数据库工具类
export class DatabaseUtils {
  private db: Db;

  constructor(dbName?: string) {
    // 通过 Mongoose 连接获取底层 Db
    const conn = getMongooseConnection();
    this.db = conn.connection.db as unknown as Db;
  }

  // 获取集合
  getCollection<T>(collectionName: string): Collection<T> {
    return (this.db.collection(collectionName) as unknown) as Collection<T>;
  }

  // 创建文档
  async create<T>(collectionName: string, data: T): Promise<DatabaseResult<T>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const result = await collection.insertOne(data as any);
      
      return {
        success: true,
        data: { ...(data as any), _id: (result as any).insertedId } as T,
        count: 1
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '创建文档失败'
      };
    }
  }

  // 批量创建文档
  async createMany<T>(collectionName: string, data: T[]): Promise<DatabaseResult<T[]>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const result = await collection.insertMany(data);
      
      const createdDocs = data.map((doc, index) => ({
        ...doc,
        _id: result.insertedIds[index]
      }));
      
      return {
        success: true,
        data: createdDocs,
        count: result.insertedCount
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '批量创建文档失败'
      };
    }
  }

  // 查找单个文档
  async findOne<T>(collectionName: string, filter: Filter<T>): Promise<DatabaseResult<T>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const result = await collection.findOne(filter);
      
      if (!result) {
        return {
          success: false,
          error: '文档未找到'
        };
      }
      
      return {
        success: true,
        data: result
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '查找文档失败'
      };
    }
  }

  // 查找多个文档
  async find<T>(
    collectionName: string, 
    filter: Filter<T> = {}, 
    options: { 
      sort?: Record<string, 1 | -1>;
      limit?: number;
      skip?: number;
      projection?: Record<string, 0 | 1>;
    } = {}
  ): Promise<DatabaseResult<T[]>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      let query = collection.find(filter);
      
      if (options.sort) {
        query = query.sort(options.sort);
      }
      
      if (options.skip) {
        query = query.skip(options.skip);
      }
      
      if (options.limit) {
        query = query.limit(options.limit);
      }
      
      if (options.projection) {
        query = query.project(options.projection);
      }
      
      const result = await query.toArray();
      
      return {
        success: true,
        data: result,
        count: result.length
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '查找文档失败'
      };
    }
  }

  // 分页查找
  async findPaginated<T>(
    collectionName: string,
    filter: Filter<T> = {},
    pagination: PaginationParams
  ): Promise<DatabaseResult<PaginatedResult<T>>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      
      // 获取总数
      const total = await collection.countDocuments(filter);
      
      // 计算分页信息
      const { page, limit, sort } = pagination;
      const skip = (page - 1) * limit;
      const totalPages = Math.ceil(total / limit);
      
      // 查找数据
      let query = collection.find(filter);
      
      if (sort) {
        query = query.sort(sort);
      }
      
      const data = await query.skip(skip).limit(limit).toArray();
      
      const result: PaginatedResult<T> = {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      };
      
      return {
        success: true,
        data: result,
        count: data.length
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '分页查找失败'
      };
    }
  }

  // 更新文档
  async updateOne<T>(
    collectionName: string,
    filter: Filter<T>,
    update: UpdateFilter<T>
  ): Promise<DatabaseResult<{ modifiedCount: number }>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const result = await collection.updateOne(filter, update);
      
      return {
        success: true,
        data: { modifiedCount: result.modifiedCount }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '更新文档失败'
      };
    }
  }

  // 批量更新文档
  async updateMany<T>(
    collectionName: string,
    filter: Filter<T>,
    update: UpdateFilter<T>
  ): Promise<DatabaseResult<{ modifiedCount: number }>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const result = await collection.updateMany(filter, update);
      
      return {
        success: true,
        data: { modifiedCount: result.modifiedCount }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '批量更新文档失败'
      };
    }
  }

  // 查找并更新
  async findOneAndUpdate<T>(
    collectionName: string,
    filter: Filter<T>,
    update: UpdateFilter<T>,
    options: FindOneAndUpdateOptions = {}
  ): Promise<DatabaseResult<T>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const result = await collection.findOneAndUpdate(filter, update, {
        returnDocument: 'after',
        ...options
      });
      
      if (!result.value) {
        return {
          success: false,
          error: '文档未找到'
        };
      }
      
      return {
        success: true,
        data: result.value
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '查找并更新失败'
      };
    }
  }

  // 删除文档
  async deleteOne<T>(collectionName: string, filter: Filter<T>): Promise<DatabaseResult<{ deletedCount: number }>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const result = await collection.deleteOne(filter);
      
      return {
        success: true,
        data: { deletedCount: result.deletedCount }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '删除文档失败'
      };
    }
  }

  // 批量删除文档
  async deleteMany<T>(collectionName: string, filter: Filter<T>): Promise<DatabaseResult<{ deletedCount: number }>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const result = await collection.deleteMany(filter);
      
      return {
        success: true,
        data: { deletedCount: result.deletedCount }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '批量删除文档失败'
      };
    }
  }

  // 聚合查询
  async aggregate<T>(
    collectionName: string,
    pipeline: any[]
  ): Promise<DatabaseResult<T[]>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const result = await collection.aggregate(pipeline).toArray();
      
      return {
        success: true,
        data: result,
        count: result.length
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '聚合查询失败'
      };
    }
  }

  // 创建索引
  async createIndex<T>(
    collectionName: string,
    indexSpec: Record<string, 1 | -1 | string>,
    options: { unique?: boolean; sparse?: boolean } = {}
  ): Promise<DatabaseResult<string>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      const indexName = await collection.createIndex(indexSpec, options);
      
      return {
        success: true,
        data: indexName
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '创建索引失败'
      };
    }
  }

  // 删除索引
  async dropIndex<T>(collectionName: string, indexName: string): Promise<DatabaseResult<boolean>> {
    try {
      const collection = this.getCollection<T>(collectionName);
      await collection.dropIndex(indexName);
      
      return {
        success: true,
        data: true
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '删除索引失败'
      };
    }
  }

  // 获取集合统计信息
  async getCollectionStats(collectionName: string): Promise<DatabaseResult<any>> {
    try {
      const collection = this.getCollection(collectionName);
      const stats = await collection.stats();
      
      return {
        success: true,
        data: {
          name: stats.ns,
          count: stats.count,
          size: stats.size,
          avgObjSize: stats.avgObjSize,
          storageSize: stats.storageSize,
          indexes: stats.nindexes,
          totalIndexSize: stats.totalIndexSize
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取集合统计信息失败'
      };
    }
  }

  // 在事务中执行操作
  async executeInTransaction<T>(
    operation: (session: mongoose.ClientSession) => Promise<T>
  ): Promise<DatabaseResult<T>> {
    try {
      const result = await executeTransaction(operation);
      
      return {
        success: true,
        data: result
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '事务执行失败'
      };
    }
  }

  // 批量操作
  async executeBulkOperations<T>(
    operations: Array<() => Promise<T>>
  ): Promise<DatabaseResult<T[]>> {
    try {
      const results = await bulkOperation(operations);
      
      return {
        success: true,
        data: results,
        count: results.length
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '批量操作失败'
      };
    }
  }
}

// 创建数据库工具实例
export const createDatabaseUtils = (dbName?: string) => new DatabaseUtils(dbName);

// 导出默认实例
export const dbUtils = createDatabaseUtils(); 