# INNOX Trading System - 系统架构文档

## 概述

INNOX Trading System 是一个基于 Next.js + TypeScript + MongoDB + LangChain AI 的智能交易分析平台。系统采用现代化的前后端分离架构，集成了用户认证、交易数据分析、AI 智能分析等功能。

## 技术栈

### 前端技术栈
- **Next.js 15.4.6** - React 全栈框架
- **TypeScript** - 类型安全的 JavaScript
- **Chakra UI** - 现代化 UI 组件库
- **React I18next** - 国际化支持
- **React Icons** - 图标库

### 后端技术栈
- **Node.js** - 服务器运行环境
- **TypeScript** - 类型安全的 JavaScript
- **MongoDB** - NoSQL 数据库
- **Mongoose** - MongoDB ODM
- **LangChain** - AI 应用开发框架
- **OpenAI API** - AI 模型服务
- **Nodemailer** - 邮件发送服务
- **bcryptjs** - 密码加密
- **jsonwebtoken** - JWT 认证

## 项目结构

```
chakra-nextjs-pro-feature-configurator/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/               # API 路由
│   │   │   └── auth/         # 认证相关 API
│   │   ├── auth/              # 认证页面
│   │   │   ├── sign-in/      # 登录页面
│   │   │   ├── sign-up/      # 注册页面
│   │   │   └── forgot-password/ # 忘记密码页面
│   │   └── innox/            # 主应用页面
│   │       └── trading/      # 交易分析模块
│   ├── components/            # React 组件
│   ├── contexts/              # React Context
│   │   ├── AuthContext.tsx   # 认证上下文
│   │   └── ConfiguratorContext.ts # 配置上下文
│   ├── locales/              # 国际化文件
│   └── styles/               # 样式文件
├── backend/                   # 后端代码
│   ├── common/               # 公共模块
│   │   └── mongo.ts         # MongoDB 连接管理
│   ├── global/               # 全局类型和常量
│   │   └── support/         # 支持模块
│   │       ├── user/        # 用户相关
│   │       └── trading/     # 交易相关
│   ├── service/              # 业务服务层
│   │   └── support/         # 支持服务
│   │       ├── user/        # 用户服务
│   │       └── trading/     # 交易服务
│   ├── config/               # 配置文件
│   │   ├── database.ts      # 数据库配置
│   │   ├── mail.ts          # 邮件配置
│   │   └── langchain.ts     # AI 配置
│   └── controllers/          # 控制器
│       ├── authController.ts # 认证控制器
│       └── aiController.ts   # AI 分析控制器
└── public/                   # 静态资源
```

## 核心功能模块

### 1. 用户认证系统

#### 功能特性
- 用户注册（邮箱验证）
- 用户登录
- 密码重置
- JWT Token 认证
- 邮箱验证码

#### 技术实现
- **注册流程**: 用户填写信息 → 密码加密 → 发送验证邮件 → 邮箱验证 → 激活账户
- **登录流程**: 验证邮箱密码 → 生成 JWT Token → 返回用户信息
- **密码重置**: 发送重置邮件 → 验证 Token → 更新密码

#### 数据模型
```typescript
// 用户模型
interface UserSchema {
  _id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'user' | 'admin';
  avatar?: string;
  company?: string;
  phone?: string;
  isEmailVerified: boolean;
  emailVerificationCode?: string;
  emailVerificationExpires?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  lastLogin?: Date;
  createTime: Date;
  updateTime: Date;
}
```

### 2. 交易数据分析

#### 功能特性
- CSV 文件导入
- 交易数据管理
- 数据可视化
- 多维度分析

#### 数据模型
```typescript
// 交易数据模型
interface TradingDataSchema {
  _id: string;
  userId: string;
  symbol: string;
  date: Date;
  time: string;
  quantity: number;
  price: number;
  side: 'buy' | 'sell';
  profit?: number;
  status?: 'win' | 'loss' | 'neutral';
  tags?: string[];
  notes?: string;
  createTime: Date;
  updateTime: Date;
}
```

### 3. AI 智能分析

#### 功能特性
- 交易表现评估
- 风险评估
- 投资建议
- 模式识别
- 智能报告生成

#### 技术实现
- **LangChain**: AI 应用开发框架
- **OpenAI GPT**: 自然语言处理
- **MongoDB Vector Store**: 向量数据库
- **自定义提示词**: 专业交易分析

#### AI 分析流程
1. 数据预处理
2. 统计分析
3. AI 模型分析
4. 生成建议
5. 报告输出

## 数据库设计

### MongoDB 集合

#### 1. users 集合
```javascript
{
  _id: ObjectId,
  email: String (unique),
  password: String (hashed),
  firstName: String,
  lastName: String,
  role: String (enum: ['user', 'admin']),
  avatar: String,
  company: String,
  phone: String,
  isEmailVerified: Boolean,
  emailVerificationCode: String,
  emailVerificationExpires: Date,
  passwordResetToken: String,
  passwordResetExpires: Date,
  lastLogin: Date,
  createTime: Date,
  updateTime: Date
}
```

#### 2. trading_data 集合
```javascript
{
  _id: ObjectId,
  userId: ObjectId (ref: users),
  symbol: String,
  date: Date,
  time: String,
  quantity: Number,
  price: Number,
  side: String (enum: ['buy', 'sell']),
  profit: Number,
  status: String (enum: ['win', 'loss', 'neutral']),
  tags: [String],
  notes: String,
  createTime: Date,
  updateTime: Date
}
```

### 索引设计
- `users.email`: 唯一索引
- `users.role`: 普通索引
- `users.isEmailVerified`: 普通索引
- `trading_data.userId_date`: 复合索引
- `trading_data.userId_symbol`: 复合索引
- `trading_data.userId_status`: 复合索引

## API 接口设计

### 认证相关 API

#### 1. 用户注册
```
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "company": "Company Name",
  "phone": "1234567890"
}

Response:
{
  "success": true,
  "message": "注册成功，请查收验证邮件",
  "token": "jwt_token",
  "user": {
    "id": "user_id",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "user",
    "isEmailVerified": false
  }
}
```

#### 2. 用户登录
```
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}

Response:
{
  "success": true,
  "message": "登录成功",
  "token": "jwt_token",
  "user": {
    "id": "user_id",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "user",
    "isEmailVerified": true,
    "avatar": "avatar_url"
  }
}
```

#### 3. 邮箱验证
```
POST /api/auth/verify-email
Content-Type: application/json

{
  "email": "user@example.com",
  "code": "123456"
}

Response:
{
  "success": true,
  "message": "邮箱验证成功"
}
```

#### 4. 忘记密码
```
POST /api/auth/forgot-password
Content-Type: application/json

{
  "email": "user@example.com"
}

Response:
{
  "success": true,
  "message": "重置邮件已发送"
}
```

### 交易数据相关 API

#### 1. 导入交易数据
```
POST /api/trading/import
Authorization: Bearer jwt_token
Content-Type: multipart/form-data

{
  "file": "csv_file",
  "userId": "user_id"
}

Response:
{
  "success": true,
  "message": "数据导入成功",
  "importedCount": 150,
  "errors": []
}
```

#### 2. 获取交易数据
```
GET /api/trading/data?userId=user_id&symbol=AAPL&startDate=2024-01-01&endDate=2024-12-31
Authorization: Bearer jwt_token

Response:
{
  "success": true,
  "data": [
    {
      "id": "trade_id",
      "symbol": "AAPL",
      "date": "2024-01-15T10:30:00Z",
      "time": "10:30:00",
      "quantity": 100,
      "price": 150.25,
      "side": "buy",
      "profit": 25.50,
      "status": "win"
    }
  ],
  "total": 150,
  "page": 1,
  "limit": 20
}
```

### AI 分析相关 API

#### 1. 交易数据分析
```
POST /api/ai/analyze
Authorization: Bearer jwt_token
Content-Type: application/json

{
  "userId": "user_id",
  "timeframe": "1m",
  "analysisType": "performance"
}

Response:
{
  "success": true,
  "analysis": {
    "summary": "AI 分析结果...",
    "statistics": {
      "totalTrades": 150,
      "winningTrades": 90,
      "losingTrades": 60,
      "totalProfit": 2500.50,
      "averageProfit": 16.67
    },
    "recommendations": "AI 建议...",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

#### 2. 生成交易报告
```
POST /api/ai/report
Authorization: Bearer jwt_token
Content-Type: application/json

{
  "userId": "user_id",
  "startDate": "2024-01-01",
  "endDate": "2024-12-31",
  "format": "pdf"
}

Response:
{
  "success": true,
  "report": {
    "content": "详细报告内容...",
    "metadata": {
      "generatedAt": "2024-01-15T10:30:00Z",
      "dataPoints": 150,
      "timeRange": {
        "start": "2024-01-01",
        "end": "2024-12-31"
      },
      "format": "pdf"
    }
  }
}
```

## 环境配置

### 必需的环境变量
```bash
# 数据库配置
MONGODB_URI=mongodb://localhost:27017/innox_trading

# JWT 配置
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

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

# MongoDB Vector Store 配置
MONGODB_COLLECTION=trading_analysis
MONGODB_INDEX_NAME=default
```

## 部署说明

### 开发环境
1. 安装依赖：`npm install`
2. 配置环境变量
3. 启动 MongoDB
4. 启动开发服务器：`npm run dev`

### 生产环境
1. 构建应用：`npm run build`
2. 启动生产服务器：`npm start`
3. 配置反向代理（Nginx）
4. 设置 SSL 证书

## 安全考虑

### 数据安全
- 密码使用 bcrypt 加密
- JWT Token 过期机制
- 邮箱验证码有效期限制
- 密码重置 Token 有效期限制

### API 安全
- 请求频率限制
- 输入数据验证
- SQL 注入防护
- XSS 攻击防护

### 隐私保护
- 用户数据加密存储
- 敏感信息脱敏
- 数据访问权限控制
- 日志记录和审计

## 性能优化

### 数据库优化
- 合理的索引设计
- 查询优化
- 连接池管理
- 数据分页

### 前端优化
- 代码分割
- 懒加载
- 缓存策略
- 图片优化

### AI 分析优化
- 异步处理
- 结果缓存
- 批量处理
- 资源限制

## 监控和日志

### 应用监控
- 性能指标监控
- 错误追踪
- 用户行为分析
- 系统健康检查

### 日志管理
- 结构化日志
- 日志级别控制
- 日志轮转
- 日志聚合

## 扩展计划

### 功能扩展
- 实时数据推送
- 移动端应用
- 社交功能
- 高级分析工具

### 技术扩展
- 微服务架构
- 容器化部署
- 云原生支持
- 多租户支持

## 总结

INNOX Trading System 采用现代化的技术栈和架构设计，提供了完整的用户认证、交易数据管理和 AI 智能分析功能。系统具有良好的可扩展性、安全性和性能表现，为交易者提供了专业的分析工具和决策支持。 