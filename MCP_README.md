# Kanban MCP Server

一个基于MCP协议的看板管理服务器，可以与opencode集成进行项目管理。

## 功能

- `list_boards`: 列出所有看板
- `get_board`: 获取看板详情
- `list_tasks`: 列出看板的所有任务
- `get_task`: 获取任务详情
- `create_task`: 创建新任务
- `update_task`: 更新任务
- `delete_task`: 删除任务
- `update_task_status`: 更新任务状态 (pending/in_progress/completed)

## 构建

```bash
cd src-tauri
cargo build --release --bin kanban-mcp-server
```

## 安装

```bash
# 复制到用户bin目录
mkdir -p ~/bin
cp target/release/kanban-mcp-server ~/bin/

# 或者复制到系统目录（需要sudo）
sudo cp target/release/kanban-mcp-server /usr/local/bin/
```

## 配置opencode

在 `~/.config/opencode/opencode.jsonc` 中添加：

```json
{
  "mcp": {
    "kanban": {
      "type": "local",
      "command": ["/Users/yourname/bin/kanban-mcp-server"],
      "enabled": true,
      "environment": {
        "KANBAN_DB_PATH": "/Users/yourname/Library/Application Support/kanban/data"
      }
    }
  }
}
```

## 使用

1. 启动opencode
2. 在对话中使用kanban工具：
   - "列出所有看板，使用kanban工具"
   - "查看看板1的所有任务，使用kanban工具"
   - "在看板1中创建一个新任务'测试任务'，使用kanban工具"

## 数据库路径

默认数据库路径为：
- macOS: `~/Library/Application Support/kanban/data`
- Linux: `~/.local/share/kanban/data`

可以通过环境变量 `KANBAN_DB_PATH` 自定义路径。
