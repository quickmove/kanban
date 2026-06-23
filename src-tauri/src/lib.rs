use serde::{Deserialize, Serialize};
use tauri::Manager;
use tauri_plugin_sql::Builder;

#[derive(Debug, Serialize, Deserialize)]
struct AppConfig {
    work_directory: Option<String>,
}

#[tauri::command]
fn get_work_directory(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let config_path = app.path().app_config_dir().map_err(|e| e.to_string())?;
    let config_file = config_path.join("config.json");

    if config_file.exists() {
        let content = std::fs::read_to_string(&config_file).map_err(|e| e.to_string())?;
        let config: AppConfig = serde_json::from_str(&content).map_err(|e| e.to_string())?;
        Ok(config.work_directory)
    } else {
        Ok(None)
    }
}

#[tauri::command]
fn set_work_directory(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let config_path = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&config_path).map_err(|e| e.to_string())?;

    let config_file = config_path.join("config.json");
    let config = AppConfig {
        work_directory: Some(path),
    };
    let content = serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?;
    std::fs::write(&config_file, content).map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
fn get_db_path(app: tauri::AppHandle, board_id: Option<i64>) -> Result<String, String> {
    let work_dir = get_work_directory(app.clone())?.ok_or("Work directory not configured")?;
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
    let work_dir = get_work_directory(app.clone())?.ok_or("Work directory not configured")?;
    let data_dir = std::path::Path::new(&work_dir).join("data");
    let boards_dir = data_dir.join("boards");

    std::fs::create_dir_all(&boards_dir).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn path_exists(path: String) -> Result<bool, String> {
    Ok(std::path::Path::new(&path).exists())
}

#[tauri::command]
fn create_directory(path: String) -> Result<(), String> {
    std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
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
        return Err("看板数据库文件不存在".to_string());
    }
    let dst = std::path::Path::new(&target_path);
    if let Some(parent) = dst.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    std::fs::copy(src, dst).map_err(|e| format!("复制文件失败: {}", e))?;
    Ok(())
}

#[tauri::command]
fn import_board_database(app: tauri::AppHandle, source_path: String, new_board_id: i64) -> Result<String, String> {
    let src = std::path::Path::new(&source_path);
    if !src.exists() {
        return Err("源文件不存在".to_string());
    }
    let work_dir = get_work_directory(app.clone())?.ok_or("未配置工作目录")?;
    let boards_dir = std::path::Path::new(&work_dir).join("data").join("boards");
    std::fs::create_dir_all(&boards_dir).map_err(|e| e.to_string())?;
    let target = boards_dir.join(format!("{}.db", new_board_id));
    std::fs::copy(src, &target).map_err(|e| format!("复制文件失败: {}", e))?;
    Ok(target.to_string_lossy().to_string())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(Builder::default().build())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_work_directory,
            set_work_directory,
            get_db_path,
            ensure_directories,
            delete_board_database,
            export_board_database,
            import_board_database,
            path_exists,
            create_directory
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
