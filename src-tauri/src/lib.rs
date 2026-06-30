use std::path::{Path, PathBuf};
use tauri::Manager;
use tauri_plugin_sql::Builder;

pub mod mcp;

fn validate_work_path(path: &str) -> Result<PathBuf, String> {
    let path = Path::new(path);

    if !path.is_absolute() {
        return Err("Path must be absolute".to_string());
    }

    let canonical = path
        .canonicalize()
        .map_err(|e| format!("Invalid path: {}", e))?;

    let blocked = ["/etc", "/usr", "/System", "/bin", "/sbin", "/private", "/var"];
    for dir in blocked {
        if canonical.starts_with(dir) {
            return Err("System directories are not allowed".to_string());
        }
    }

    if !canonical.is_dir() {
        return Err("Path does not exist or is not a directory".to_string());
    }

    Ok(canonical)
}

#[tauri::command]
fn get_work_directory(app: tauri::AppHandle) -> Result<String, String> {
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
    Ok(data_dir.to_string_lossy().to_string())
}

#[tauri::command]
fn get_db_path(app: tauri::AppHandle, board_id: Option<i64>) -> Result<String, String> {
    let work_dir = get_work_directory(app.clone())?;
    let data_dir = std::path::Path::new(&work_dir).join("data");

    if let Some(id) = board_id {
        let boards_dir = data_dir.join("boards");
        Ok(boards_dir
            .join(format!("{}.db", id))
            .to_string_lossy()
            .to_string())
    } else {
        Ok(data_dir.join("app.db").to_string_lossy().to_string())
    }
}

#[tauri::command]
fn ensure_directories(app: tauri::AppHandle) -> Result<(), String> {
    let work_dir = get_work_directory(app.clone())?;
    let validated_path = validate_work_path(&work_dir)?;
    let data_dir = validated_path.join("data");
    let boards_dir = data_dir.join("boards");

    std::fs::create_dir_all(&boards_dir).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn delete_board_database(app: tauri::AppHandle, board_id: i64) -> Result<(), String> {
    let db_path = get_db_path(app, Some(board_id))?;
    let path = std::path::Path::new(&db_path);
    if path.exists() {
        std::fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn export_board_database(app: tauri::AppHandle, board_id: i64, target_path: String) -> Result<(), String> {
    let db_path = get_db_path(app, Some(board_id))?;
    let src = std::path::Path::new(&db_path);
    if !src.exists() {
        return Err("Board database file does not exist".to_string());
    }
    let dst = std::path::Path::new(&target_path);
    if let Some(parent) = dst.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    std::fs::copy(src, dst).map_err(|e| format!("Failed to copy file: {}", e))?;
    Ok(())
}

#[tauri::command]
fn import_board_database(app: tauri::AppHandle, source_path: String, new_board_id: i64) -> Result<String, String> {
    let src = std::path::Path::new(&source_path);
    if !src.exists() {
        return Err("Source file does not exist".to_string());
    }
    let work_dir = get_work_directory(app.clone())?;
    let boards_dir = std::path::Path::new(&work_dir).join("data").join("boards");
    std::fs::create_dir_all(&boards_dir).map_err(|e| e.to_string())?;
    let target = boards_dir.join(format!("{}.db", new_board_id));
    std::fs::copy(src, &target).map_err(|e| format!("Failed to copy file: {}", e))?;
    Ok(target.to_string_lossy().to_string())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(Builder::default().build())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_work_directory,
            get_db_path,
            ensure_directories,
            delete_board_database,
            export_board_database,
            import_board_database
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
