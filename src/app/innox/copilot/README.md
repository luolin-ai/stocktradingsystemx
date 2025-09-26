# Copilot 聊天界面

这是一个模块化的聊天界面实现，具有固定底部输入框、抽屉折叠、最小化功能，并且聊天内容区域可以滚动查看历史记录。

## 目录结构

```
copilot/
├── components/           # 子组件目录
│   ├── ChatSidebar.tsx  # 聊天侧边栏组件
│   ├── ChatArea.tsx     # 聊天区域组件
│   ├── MessageBubble.tsx # 消息气泡组件
│   ├── WelcomeScreen.tsx # 欢迎界面组件
│   └── FixedInputBar.tsx # 固定输入框组件
├── types/               # 类型定义
│   └── index.ts         # 所有接口定义
├── index.tsx            # 主页面组件
└── README.md           # 说明文档
```

## 功能特性

### 1. 固定底部输入框
- 输入框始终固定在页面底部
- 支持自适应手机端
- 聊天内容区域可以独立滚动

### 2. 抽屉折叠功能
- 侧边栏支持展开/折叠
- 收藏夹和聊天列表可以独立控制显示
- 移动端支持抽屉式侧边栏

### 3. 最小化功能
- 聊天列表可以最小化
- 收藏夹可以最小化
- 保持界面整洁

### 4. 响应式设计
- 桌面端：侧边栏 + 主聊天区域
- 移动端：抽屉式侧边栏 + 主聊天区域
- 输入框在所有设备上都固定在底部

### 5. 聊天功能
- 支持多聊天会话
- 消息历史记录
- 收藏夹功能
- 搜索聊天记录
- 复制消息内容

## 组件说明

### ChatSidebar
聊天侧边栏组件，包含：
- 新建聊天按钮
- 搜索聊天功能
- 收藏夹列表
- 聊天历史列表
- 移动端抽屉支持

### ChatArea
聊天区域组件，包含：
- 消息显示区域
- 欢迎界面
- 自动滚动到底部
- 加载状态显示

### MessageBubble
消息气泡组件，包含：
- 用户和AI消息区分
- 时间戳显示
- 复制消息功能

### WelcomeScreen
欢迎界面组件，包含：
- AI头像
- 标题和副标题
- 建议问题按钮

### FixedInputBar
固定输入框组件，包含：
- 输入框
- 发送按钮
- 键盘快捷键支持
- 加载状态

## 使用方法

```tsx
import CopilotPage from 'views/admin/innox/copilot';

// 在路由中使用
<Route path="/copilot" element={<CopilotPage />} />
```

## 翻译支持

所有文本都使用 `react-i18next` 进行国际化，支持以下翻译键：

- `copilot.newChat` - 新建聊天
- `copilot.searchChats` - 搜索聊天
- `copilot.favorites` - 收藏夹
- `copilot.chats` - 聊天
- `copilot.thinking` - AI正在思考
- `chat.title` - 向 INNOX AI 提问开始
- `chat.subtitle` - 获取智能金融分析和市场洞察
- `chat.suggestedQuestions` - 建议问题
- `chat.inputPlaceholder` - 输入您的问题...
- `chat.sendMessage` - 发送消息
- `chat.enterToSend` - 按 Enter 发送, Shift + Enter 换行

## API 集成

组件已集成 API 调用功能，支持：
- 发送消息到后端
- 接收AI响应
- 错误处理和重试
- 模拟响应作为后备

## 样式主题

支持浅色和深色主题，使用 Chakra UI 的主题系统：
- 响应式颜色模式
- 一致的视觉设计
- 无障碍访问支持 