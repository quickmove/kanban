# 看板应用开发计划

## 技术栈选择
- **前端框架**: Next.js 14 (React)
- **样式**: Tailwind CSS
- **数据库**: SQLite (通过 better-sqlite3)
- **富文本编辑**: 使用 Markdown 格式 + 预览
- **状态管理**: React hooks

## 功能需求
1. **看板管理**
   - 创建、编辑、删除看板
   - 每个看板包含标题、日期（开始时间、结束时间可选）
   - 未结束时结束时间显示"～"

2. **项目拆分**
   - 每个看板可包含多个项目
   - 支持拖拽排序（可选）

3. **内容编辑**
   - Markdown 格式编辑
   - 支持粗体、斜体、下划线、删除线、字体颜色
   - 实时预览功能

4. **数据存储**
   - 使用 SQLite 本地存储
   - 支持数据持久化

## 项目结构
```
kanban/
├── app/                    # Next.js App Router
│   ├── api/               # API 路由
│   ├── components/        # React 组件
│   ├── lib/               # 工具函数
│   ├── page.tsx           # 首页
│   └── layout.tsx         # 布局
├── public/                # 静态资源
├── types/                 # TypeScript 类型定义
├── package.json
├── tailwind.config.js
├── tsconfig.json
└── next.config.js
```

## 开发步骤

### 阶段一：项目初始化
1. 初始化 Next.js 项目
2. 安装依赖（better-sqlite3, react-markdown 等）
3. 配置 TypeScript 和 Tailwind CSS

### 阶段二：数据库设计
1. 设计看板表（boards）
2. 设计项目表（items）
3. 创建 SQLite 数据库初始化脚本

### 阶段三：后端 API
1. 实现看板 CRUD API
2. 实现项目 CRUD API
3. 数据验证和错误处理

### 阶段四：前端界面
1. 看板列表页面
2. 看板详情页面
3. Markdown 编辑器组件
4. 日期选择器组件

### 阶段五：功能完善
1. 拖拽排序（可选）
2. 搜索和过滤
3. 响应式设计

## 预计时间
- 阶段一：0.5 小时
- 阶段二：0.5 小时
- 阶段三：1 小时
- 阶段四：2 小时
- 阶段五：1 小时
- 总计：约 5 小时
