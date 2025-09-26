import type { ClientSession } from 'mongodb';

/**
 * 安全的upsert操作，避免MongoDB事务中的upsert索引问题
 * @param collection MongoDB集合
 * @param filter 查询条件
 * @param update 更新内容
 * @param session 事务会话
 * @param options 其他选项
 */
export const safeUpsert = async <T>(
  collection: {
    findOne: (filter: any, projection?: any, options?: any) => Promise<T | null>;
    updateOne: (filter: any, update: any, options?: any) => Promise<any>;
    insertOne: (doc: any, options?: any) => Promise<any>;
  },
  filter: any,
  update: any,
  session?: ClientSession,
  options?: any
) => {
  // 先尝试查找现有记录
  const existingDoc = await collection.findOne(filter, { _id: 1 }, { session });

  if (existingDoc) {
    // 如果记录存在，使用updateOne
    return await collection.updateOne(filter, update, { session, ...options });
  } else {
    // 如果记录不存在，使用insertOne
    // 处理 $set 操作符，提取实际的数据
    let insertData = { ...filter };
    
    // 清理查询操作符，只保留实际数据字段
    Object.keys(insertData).forEach(key => {
      if (typeof insertData[key] === 'object' && insertData[key] !== null) {
        // 检查是否包含 MongoDB 操作符
        const hasOperator = Object.keys(insertData[key]).some(k => k.startsWith('$'));
        if (hasOperator) {
          delete insertData[key];
        }
      }
    });
    
    if (update.$set) {
      // 如果有 $set，提取其中的数据
      insertData = { ...insertData, ...update.$set };
    } else {
      // 如果没有 $set，直接合并
      insertData = { ...insertData, ...update };
    }
    
    return await collection.insertOne(insertData, { session, ...options });
  }
}; 