# Kanban 看板应用

一个基于 Next.js + Tauri 构建的桌面端看板应用，支持任务管理、拖拽排序、Markdown 编辑等功能。

## 技术栈

- **前端框架**: Next.js 16 + React 19
- **桌面框架**: Tauri 2
- **样式**: Tailwind CSS 4
- **数据库**: SQLite (通过 @tauri-apps/plugin-sql)
- **富文本**: Markdown 编辑与预览 (react-markdown)

## 功能特性

- 多看板管理（创建、编辑、删除）
- 任务状态管理（TODO / DOING / DONE）
- 拖拽排序任务
- Markdown 内容编辑与预览
- 任务日期管理
- 看板导入/导出 (.db 文件)

## 快速开始

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
# Web 开发
npm run dev

# Tauri 桌面开发
npm run tauri:dev
```

### 构建

```bash
# 构建桌面应用
npm run tauri:build
```

## 项目结构

```
kanban/
├── src/
│   ├── app/              # Next.js 页面
│   ├── components/       # React 组件
│   ├── lib/              # 工具函数与数据库操作
│   └── types/            # TypeScript 类型
├── src-tauri/            # Tauri 后端
│   ├── src/              # Rust 代码
│   └── migrations/       # 数据库迁移
└── public/               # 静态资源
```

## 使用说明

1. 点击「新建看板」创建看板
2. 点击看板进入任务视图
3. 点击「添加任务」创建新任务
4. 拖拽任务卡片可在不同状态列之间移动
5. 点击编辑图标修改任务内容
