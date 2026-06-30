use rmcp::{
    handler::server::wrapper::Parameters,
    model::{CallToolResult, Content, ServerCapabilities, ServerInfo},
    schemars, tool, tool_handler, tool_router,
    ErrorData as McpError,
    ServerHandler,
};
use serde::Deserialize;
use std::sync::Arc;
use tokio::sync::Mutex;

use super::database::KanbanDatabase;

// 参数结构体
#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct GetBoardParams {
    pub board_id: i64,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct ListTasksParams {
    pub board_id: i64,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct GetTaskParams {
    pub board_id: i64,
    pub task_id: i64,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct CreateTaskParams {
    pub board_id: i64,
    pub title: String,
    pub content: Option<String>,
    pub status: Option<String>,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct UpdateTaskParams {
    pub board_id: i64,
    pub task_id: i64,
    pub title: Option<String>,
    pub content: Option<String>,
    pub status: Option<String>,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct DeleteTaskParams {
    pub board_id: i64,
    pub task_id: i64,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct UpdateTaskStatusParams {
    pub board_id: i64,
    pub task_id: i64,
    pub status: String,
}

// MCP工具实现
#[derive(Clone)]
pub struct KanbanTools {
    db: Arc<Mutex<KanbanDatabase>>,
    tool_router: rmcp::handler::server::tool::ToolRouter<Self>,
}

#[tool_router]
impl KanbanTools {
    pub fn new(db: KanbanDatabase) -> Self {
        Self {
            db: Arc::new(Mutex::new(db)),
            tool_router: Self::tool_router(),
        }
    }

    #[tool(description = "列出所有看板")]
    async fn list_boards(&self) -> Result<CallToolResult, McpError> {
        let db = self.db.lock().await;
        match db.list_boards() {
            Ok(boards) => {
                let json = serde_json::to_string_pretty(&boards).unwrap_or_default();
                Ok(CallToolResult::success(vec![Content::text(json)]))
            }
            Err(e) => Ok(CallToolResult::error(vec![Content::text(format!("Error: {}", e))])),
        }
    }

    #[tool(description = "获取看板详情")]
    async fn get_board(&self, Parameters(params): Parameters<GetBoardParams>) -> Result<CallToolResult, McpError> {
        let db = self.db.lock().await;
        match db.get_board(params.board_id) {
            Ok(Some(board)) => {
                let json = serde_json::to_string_pretty(&board).unwrap_or_default();
                Ok(CallToolResult::success(vec![Content::text(json)]))
            }
            Ok(None) => Ok(CallToolResult::error(vec![Content::text("Board not found")])),
            Err(e) => Ok(CallToolResult::error(vec![Content::text(format!("Error: {}", e))])),
        }
    }

    #[tool(description = "列出看板的所有任务")]
    async fn list_tasks(&self, Parameters(params): Parameters<ListTasksParams>) -> Result<CallToolResult, McpError> {
        let db = self.db.lock().await;
        match db.list_tasks(params.board_id) {
            Ok(tasks) => {
                let json = serde_json::to_string_pretty(&tasks).unwrap_or_default();
                Ok(CallToolResult::success(vec![Content::text(json)]))
            }
            Err(e) => Ok(CallToolResult::error(vec![Content::text(format!("Error: {}", e))])),
        }
    }

    #[tool(description = "获取任务详情")]
    async fn get_task(&self, Parameters(params): Parameters<GetTaskParams>) -> Result<CallToolResult, McpError> {
        let db = self.db.lock().await;
        match db.get_task(params.board_id, params.task_id) {
            Ok(Some(task)) => {
                let json = serde_json::to_string_pretty(&task).unwrap_or_default();
                Ok(CallToolResult::success(vec![Content::text(json)]))
            }
            Ok(None) => Ok(CallToolResult::error(vec![Content::text("Task not found")])),
            Err(e) => Ok(CallToolResult::error(vec![Content::text(format!("Error: {}", e))])),
        }
    }

    #[tool(description = "创建新任务")]
    async fn create_task(&self, Parameters(params): Parameters<CreateTaskParams>) -> Result<CallToolResult, McpError> {
        let db = self.db.lock().await;
        let content = params.content.unwrap_or_default();
        let status = params.status.unwrap_or_else(|| "pending".to_string());

        match db.create_task(
            params.board_id,
            &params.title,
            &content,
            &status,
            params.start_date.as_deref(),
            params.end_date.as_deref(),
        ) {
            Ok(task) => {
                let json = serde_json::to_string_pretty(&task).unwrap_or_default();
                Ok(CallToolResult::success(vec![Content::text(json)]))
            }
            Err(e) => Ok(CallToolResult::error(vec![Content::text(format!("Error: {}", e))])),
        }
    }

    #[tool(description = "更新任务")]
    async fn update_task(&self, Parameters(params): Parameters<UpdateTaskParams>) -> Result<CallToolResult, McpError> {
        let db = self.db.lock().await;
        match db.update_task(
            params.board_id,
            params.task_id,
            params.title.as_deref(),
            params.content.as_deref(),
            params.status.as_deref(),
            params.start_date.as_deref(),
            params.end_date.as_deref(),
        ) {
            Ok(()) => Ok(CallToolResult::success(vec![Content::text("Task updated successfully")])),
            Err(e) => Ok(CallToolResult::error(vec![Content::text(format!("Error: {}", e))])),
        }
    }

    #[tool(description = "删除任务")]
    async fn delete_task(&self, Parameters(params): Parameters<DeleteTaskParams>) -> Result<CallToolResult, McpError> {
        let db = self.db.lock().await;
        match db.delete_task(params.board_id, params.task_id) {
            Ok(()) => Ok(CallToolResult::success(vec![Content::text("Task deleted successfully")])),
            Err(e) => Ok(CallToolResult::error(vec![Content::text(format!("Error: {}", e))])),
        }
    }

    #[tool(description = "更新任务状态 (pending/in_progress/completed)")]
    async fn update_task_status(
        &self,
        Parameters(params): Parameters<UpdateTaskStatusParams>,
    ) -> Result<CallToolResult, McpError> {
        let db = self.db.lock().await;
        match db.update_task_status(params.board_id, params.task_id, &params.status) {
            Ok(()) => Ok(CallToolResult::success(vec![Content::text("Task status updated successfully")])),
            Err(e) => Ok(CallToolResult::error(vec![Content::text(format!("Error: {}", e))])),
        }
    }
}

#[tool_handler]
impl ServerHandler for KanbanTools {
    fn get_info(&self) -> ServerInfo {
        ServerInfo {
            instructions: Some("Kanban board management MCP server".into()),
            capabilities: ServerCapabilities::builder().enable_tools().build(),
            ..Default::default()
        }
    }
}
