# INNOX Trading System - 数据库架构文档

## 概述

我是基于先进的 default 模型构建，在 Cursor IDE 平台上为您提供全方位的技术支持，可以帮你完成很多与编程和开发相关的任务。

本系统采用全局 MongoDB 数据库管理架构，提供统一的用户管理和独立的功能模块支持。

## 系统架构

### 1. 核心组件

#### 1.1 数据库管理器 (`backend/common/database.ts`)
- **单例模式**：确保全局唯一的数据库连接实例
- **连接池管理**：自动管理 MongoDB 连接池
- **健康检查**：实时监控数据库连接状态
- **事务支持**：提供 ACID 事务操作
- **错误处理**：完善的错误处理和重连机制

#### 1.2 数据库中间件 (`backend/middleware/database.ts`)
- **自动连接**：API 路由自动管理数据库连接
- **健康检查**：请求前验证数据库状态
- **事务中间件**：支持事务操作的 API 路由
- **连接状态**：在响应头中提供数据库状态信息

#### 1.3 数据库工具 (`backend/utils/database.ts`)
- **CRUD 操作**：完整的增删改查功能
- **分页查询**：支持复杂的分页和排序
- **聚合查询**：MongoDB 聚合管道支持
- **索引管理**：动态创建和管理索引
- **批量操作**：高效的批量数据处理

### 2. 用户管理系统

#### 2.1 用户模型 (`backend/models/UserModel.ts`)
```typescript
interface IUser {
  _id?: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: UserRoleEnum;
  isEmailVerified: boolean;
  profile?: {
    avatar?: string;
    phone?: string;
    preferences?: {
      language: string;
      timezone: string;
      theme: string;
    };
  };
  tradingSettings?: {
    defaultTimeframe: string;
    riskLevel: 'low' | 'medium' | 'high';
    maxPositionSize: number;
  };
  subscription?: {
    plan: 'free' | 'basic' | 'premium' | 'enterprise';
    features: string[];
    usage: {
      apiCalls: number;
      storageUsed: number;
    };
  };
  sessions?: Array<{
    sessionId: string;
    device: string;
    lastActive: Date;
  }>;
}
```

#### 2.2 用户服务 (`backend/services/UserService.ts`)
- **用户注册**：邮箱验证、密码加密
- **用户登录**：JWT 令牌生成、会话管理
- **密码重置**：安全的密码重置流程
- **用户管理**：CRUD 操作、权限控制
- **会话管理**：多设备登录支持

### 3. 监控和日志系统

#### 3.1 数据库监控 (`backend/utils/monitor.ts`)
- **实时监控**：数据库连接状态监控
- **性能指标**：响应时间、内存使用等
- **事件记录**：系统事件的时间序列记录
- **健康报告**：定期生成系统健康报告

#### 3.2 启动初始化 (`backend/startup/init.ts`)
- **应用启动**：统一的系统启动流程
- **数据库初始化**：自动创建集合和索引
- **连接验证**：启动时验证所有服务连接
- **监控启动**：自动启动系统监控

## 数据库设计

### 1. 集合结构

#### 1.1 用户集合 (`users`)
```javascript
{
  _id: ObjectId,
  email: String (unique),
  password: String (hashed),
  firstName: String,
  lastName: String,
  role: String (enum),
  isEmailVerified: Boolean,
  profile: {
    avatar: String,
    phone: String,
    preferences: {
      language: String,
      timezone: String,
      theme: String
    }
  },
  tradingSettings: {
    defaultTimeframe: String,
    riskLevel: String,
    maxPositionSize: Number
  },
  subscription: {
    plan: String,
    startDate: Date,
    features: [String],
    usage: {
      apiCalls: Number,
      storageUsed: Number
    }
  },
  sessions: [{
    sessionId: String,
    device: String,
    lastActive: Date
  }],
  createTime: Date,
  updateTime: Date
}
```

#### 1.2 交易数据集合 (`trading_data`)
```javascript
{
  _id: ObjectId,
  userId: ObjectId (ref: users),
  symbol: String,
  date: Date,
  time: String,
  quantity: Number,
  price: Number,
  side: String (buy/sell),
  profit: Number,
  status: String,
  tags: [String],
  notes: String,
  createTime: Date,
  updateTime: Date
}
```

### 2. 索引设计

#### 2.1 用户集合索引
```javascript
// 邮箱唯一索引
{ email: 1 } (unique)

// 角色索引
{ role: 1 }

// 邮箱验证状态索引
{ isEmailVerified: 1 }

// 创建时间索引
{ createTime: -1 }

// 订阅计划索引
{ 'subscription.plan': 1 }
```

#### 2.2 交易数据集合索引
```javascript
// 用户ID索引
{ userId: 1 }

// 日期索引
{ date: -1 }

// 交易对索引
{ symbol: 1 }

// 状态索引
{ status: 1 }

// 复合索引
{ userId: 1, date: -1 }
{ symbol: 1, date: -1 }
```

## API 接口设计

### 1. 用户管理接口

#### 1.1 用户注册
```typescript
POST /api/auth/register
{
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}
```

#### 1.2 用户登录
```typescript
POST /api/auth/login
{
  email: string;
  password: string;
  rememberMe?: boolean;
}
```

#### 1.3 邮箱验证
```typescript
POST /api/auth/verify-email
{
  code: string;
}
```

#### 1.4 密码重置
```typescript
POST /api/auth/forgot-password
{
  email: string;
}

POST /api/auth/reset-password
{
  token: string;
  newPassword: string;
}
```

### 2. 交易数据接口

#### 2.1 交易数据操作
```typescript
POST /api/trading/data
{
  action: 'create' | 'list' | 'update' | 'delete';
  data: any;
}
```

### 3. 系统监控接口

#### 3.1 健康检查
```typescript
GET /api/health
```

#### 3.2 监控数据
```typescript
GET /api/monitoring
```

## 使用示例

### 1. 在 API 路由中使用

```typescript
import { withDatabaseAndHealthCheck } from '../middleware/database';
import { userService } from '../services/UserService';

export const registerHandler = withDatabaseAndHealthCheck(async (req: NextRequest) => {
  const body = await req.json();
  const result = await userService.createUser(body);
  
  return NextResponse.json({
    success: result.success,
    data: result.user,
    error: result.error
  });
});
```

### 2. 直接使用数据库工具

```typescript
import { dbUtils } from '../utils/database';

// 创建数据
const result = await dbUtils.create('trading_data', {
  userId: 'user123',
  symbol: 'AAPL',
  quantity: 100,
  price: 150.50
});

// 分页查询
const listResult = await dbUtils.findPaginated('trading_data', 
  { userId: 'user123' },
  { page: 1, limit: 10, sort: { createTime: -1 } }
);
```

### 3. 使用事务操作

```typescript
import { executeTransaction } from '../common/database';

const result = await executeTransaction(async (session) => {
  // 在事务中执行多个操作
  const user = await UserModel.findById(userId).session(session);
  const tradingData = await TradingDataModel.create([data], { session });
  
  return { user, tradingData };
});
```

## 环境配置

### 1. 环境变量
```bash
# 数据库配置
MONGODB_URI=mongodb://localhost:27017/innox_trading

# JWT 配置
JWT_SECRET=your-secret-key

# 邮件配置
MY_MAIL=your-email@example.com
MAIL_CODE=your-email-password
SMTP_HOST=smtp.example.com
SMTP_PORT=465
SMTP_SECURE=true

# OpenAI 配置
OPENAI_API_KEY=your-openai-api-key
```

### 2. 启动脚本
```bash
# 初始化数据库
node backend/scripts/init-database.ts

# 启动应用
npm run dev
```

## 安全特性

### 1. 密码安全
- bcrypt 加密存储
- 密码强度验证
- 密码重置令牌

### 2. 会话管理
- JWT 令牌认证
- 多设备登录支持
- 会话超时控制

### 3. 数据保护
- 输入验证和清理
- SQL 注入防护
- XSS 攻击防护

## 性能优化

### 1. 数据库优化
- 连接池管理
- 索引优化
- 查询优化

### 2. 缓存策略
- Redis 缓存支持
- 内存缓存
- CDN 缓存

### 3. 监控告警
- 性能指标监控
- 错误率监控
- 资源使用监控

## 扩展性

### 1. 模块化设计
- 独立的功能模块
- 可插拔的组件
- 微服务架构支持

### 2. 多租户支持
- 租户隔离
- 数据分区
- 权限控制

### 3. API 版本控制
- 版本化 API
- 向后兼容
- 渐进式升级

这个架构提供了完整的数据库管理解决方案，支持全局用户管理和独立功能模块，确保系统的可扩展性、安全性和性能。 