use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Board {
    pub id: i64,
    pub title: String,
    pub description: String,
    pub file_name: String,
    pub last_opened_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Task {
    pub id: i64,
    pub title: String,
    pub content: String,
    pub sort_order: i64,
    pub status: String,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

pub struct KanbanDatabase {
    app_db: Connection,
    data_dir: std::path::PathBuf,
}

impl KanbanDatabase {
    pub fn new(data_dir: &Path) -> Result<Self> {
        let app_db_path = data_dir.join("app.db");
        let app_db = Connection::open(app_db_path)?;

        // 启用WAL模式以支持并发访问
        app_db.execute_batch("PRAGMA journal_mode=WAL;")?;

        Ok(Self {
            app_db,
            data_dir: data_dir.to_path_buf(),
        })
    }

    pub fn list_boards(&self) -> Result<Vec<Board>> {
        let mut stmt = self.app_db.prepare(
            "SELECT id, title, description, file_name, last_opened_at, created_at, updated_at 
             FROM boards ORDER BY last_opened_at DESC",
        )?;

        let boards = stmt
            .query_map([], |row| {
                Ok(Board {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    description: row.get(2)?,
                    file_name: row.get(3)?,
                    last_opened_at: row.get(4)?,
                    created_at: row.get(5)?,
                    updated_at: row.get(6)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;

        Ok(boards)
    }

    pub fn get_board(&self, board_id: i64) -> Result<Option<Board>> {
        let mut stmt = self.app_db.prepare(
            "SELECT id, title, description, file_name, last_opened_at, created_at, updated_at 
             FROM boards WHERE id = ?1",
        )?;

        let mut boards = stmt.query_map(params![board_id], |row| {
            Ok(Board {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                file_name: row.get(3)?,
                last_opened_at: row.get(4)?,
                created_at: row.get(5)?,
                updated_at: row.get(6)?,
            })
        })?;

        Ok(boards.next().transpose()?)
    }

    fn get_board_db_path(&self, board_id: i64) -> std::path::PathBuf {
        self.data_dir
            .join("boards")
            .join(format!("{}.db", board_id))
    }

    pub fn list_tasks(&self, board_id: i64) -> Result<Vec<Task>> {
        let db_path = self.get_board_db_path(board_id);
        let board_db = Connection::open(db_path)?;

        let mut stmt = board_db.prepare(
            "SELECT id, title, content, sort_order, status, start_date, end_date, created_at, updated_at 
             FROM board_items ORDER BY sort_order",
        )?;

        let tasks = stmt
            .query_map([], |row| {
                Ok(Task {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    content: row.get(2)?,
                    sort_order: row.get(3)?,
                    status: row.get(4)?,
                    start_date: row.get(5)?,
                    end_date: row.get(6)?,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;

        Ok(tasks)
    }

    pub fn get_task(&self, board_id: i64, task_id: i64) -> Result<Option<Task>> {
        let db_path = self.get_board_db_path(board_id);
        let board_db = Connection::open(db_path)?;

        let mut stmt = board_db.prepare(
            "SELECT id, title, content, sort_order, status, start_date, end_date, created_at, updated_at 
             FROM board_items WHERE id = ?1",
        )?;

        let mut tasks = stmt.query_map(params![task_id], |row| {
            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                content: row.get(2)?,
                sort_order: row.get(3)?,
                status: row.get(4)?,
                start_date: row.get(5)?,
                end_date: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        })?;

        Ok(tasks.next().transpose()?)
    }

    pub fn create_task(
        &self,
        board_id: i64,
        title: &str,
        content: &str,
        status: &str,
        start_date: Option<&str>,
        end_date: Option<&str>,
    ) -> Result<Task> {
        let db_path = self.get_board_db_path(board_id);
        let board_db = Connection::open(db_path)?;

        // 获取当前最大的sort_order
        let max_order: i64 = board_db
            .query_row(
                "SELECT COALESCE(MAX(sort_order), 0) FROM board_items",
                [],
                |row| row.get(0),
            )
            .unwrap_or(0);

        let new_order = max_order + 1;

        board_db.execute(
            "INSERT INTO board_items (title, content, sort_order, status, start_date, end_date) 
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![title, content, new_order, status, start_date, end_date],
        )?;

        let new_id = board_db.last_insert_rowid();

        self.get_task(board_id, new_id)?
            .ok_or_else(|| rusqlite::Error::QueryReturnedNoRows)
    }

    pub fn update_task(
        &self,
        board_id: i64,
        task_id: i64,
        title: Option<&str>,
        content: Option<&str>,
        status: Option<&str>,
        start_date: Option<&str>,
        end_date: Option<&str>,
    ) -> Result<()> {
        let db_path = self.get_board_db_path(board_id);
        let board_db = Connection::open(db_path)?;

        // 先获取当前任务
        let current_task = self.get_task(board_id, task_id)?.ok_or_else(|| {
            rusqlite::Error::QueryReturnedNoRows
        })?;

        let new_title = title.unwrap_or(&current_task.title);
        let new_content = content.unwrap_or(&current_task.content);
        let new_status = status.unwrap_or(&current_task.status);
        let new_start_date = start_date.or(current_task.start_date.as_deref());
        let new_end_date = end_date.or(current_task.end_date.as_deref());

        board_db.execute(
            "UPDATE board_items SET 
             title = ?1, content = ?2, status = ?3, start_date = ?4, end_date = ?5,
             updated_at = datetime('now', 'localtime')
             WHERE id = ?6",
            params![new_title, new_content, new_status, new_start_date, new_end_date, task_id],
        )?;

        Ok(())
    }

    pub fn delete_task(&self, board_id: i64, task_id: i64) -> Result<()> {
        let db_path = self.get_board_db_path(board_id);
        let board_db = Connection::open(db_path)?;

        board_db.execute("DELETE FROM board_items WHERE id = ?1", params![task_id])?;

        Ok(())
    }

    pub fn update_task_status(
        &self,
        board_id: i64,
        task_id: i64,
        status: &str,
    ) -> Result<()> {
        let db_path = self.get_board_db_path(board_id);
        let board_db = Connection::open(db_path)?;

        board_db.execute(
            "UPDATE board_items SET 
             status = ?1, updated_at = datetime('now', 'localtime')
             WHERE id = ?2",
            params![status, task_id],
        )?;

        Ok(())
    }
}
