use std::path::PathBuf;

use kanban_lib::mcp::{database::KanbanDatabase, server::run_mcp_server};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // 从环境变量或默认路径获取数据目录
    let data_dir = std::env::var("KANBAN_DB_PATH")
        .map(PathBuf::from)
        .unwrap_or_else(|_| {
            // 默认路径：macOS的Application Support目录
            let home = std::env::var("HOME").unwrap_or_default();
            PathBuf::from(home)
                .join("Library/Application Support/kanban/data")
        });

    // 确保目录存在
    std::fs::create_dir_all(&data_dir)?;

    // 启动MCP服务器
    run_mcp_server(&data_dir).await
}
