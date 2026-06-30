use rmcp::{transport::stdio, ServiceExt};
use std::path::Path;

use super::{database::KanbanDatabase, tools::KanbanTools};

pub async fn run_mcp_server(data_dir: &Path) -> Result<(), Box<dyn std::error::Error>> {
    // 初始化数据库
    let db = KanbanDatabase::new(data_dir)?;

    // 创建MCP工具
    let tools = KanbanTools::new(db);

    // 启动MCP服务器（stdio模式）
    let server = tools.serve(stdio()).await?;

    // 等待服务器关闭
    server.waiting().await?;

    Ok(())
}
