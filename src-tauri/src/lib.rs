use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, RwLock};
use uuid::Uuid;

#[cfg(desktop)]
use std::sync::OnceLock;
#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WindowEvent,
};

pub struct AppState {
    pub upload_dir: Arc<RwLock<PathBuf>>,
    pub auth_token: String,
}

pub fn default_upload_dir() -> PathBuf {
    dirs::download_dir()
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")))
}

pub fn load_or_create_auth_token() -> String {
    let base_dir = dirs::data_local_dir()
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")))
        .join("SendIzzi");
    let token_path = base_dir.join("auth_token.txt");

    if let Ok(existing) = fs::read_to_string(&token_path) {
        let trimmed = existing.trim().to_string();
        if !trimmed.is_empty() {
            return trimmed;
        }
    }

    let token = Uuid::new_v4().to_string();
    let _ = fs::create_dir_all(&base_dir);
    let _ = fs::write(&token_path, &token);
    token
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn get_auth_token(state: tauri::State<'_, AppState>) -> String {
    state.auth_token.clone()
}

#[tauri::command]
fn get_upload_dir(state: tauri::State<'_, AppState>) -> Result<String, String> {
    let dir = state
        .upload_dir
        .read()
        .map_err(|_| "Failed to read upload directory state".to_string())?;
    Ok(dir.to_string_lossy().into_owned())
}

#[tauri::command]
fn set_upload_dir(path: String, state: tauri::State<'_, AppState>) -> Result<String, String> {
    let new_path = PathBuf::from(&path);
    if !new_path.exists() || !new_path.is_dir() {
        return Err("O diretório selecionado não existe ou não é uma pasta válida.".to_string());
    }

    let mut dir = state
        .upload_dir
        .write()
        .map_err(|_| "Failed to update upload directory state".to_string())?;
    *dir = new_path.clone();
    Ok(new_path.to_string_lossy().into_owned())
}

#[cfg(desktop)]
fn setup_tray(app: &tauri::App) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "open", "Abrir SendIzzi", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

    let mut tray_builder = TrayIconBuilder::new()
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        tray_builder = tray_builder.icon(icon);
    }

    tray_builder.build(app)?;
    Ok(())
}

#[cfg(desktop)]
pub fn run_desktop(
    upload_dir: Arc<RwLock<PathBuf>>,
    auth_token: String,
    app_handle_slot: Arc<OnceLock<tauri::AppHandle>>,
) {
    tauri::Builder::default()
        .manage(AppState {
            upload_dir,
            auth_token,
        })
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_notification::init())
        .setup(move |app| {
            let _ = app_handle_slot.set(app.handle().clone());
            setup_tray(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            get_auth_token,
            get_upload_dir,
            set_upload_dir
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let upload_dir = Arc::new(RwLock::new(default_upload_dir()));
    let auth_token = load_or_create_auth_token();

    #[cfg(desktop)]
    {
        run_desktop(upload_dir, auth_token, Arc::new(OnceLock::new()));
    }

    #[cfg(not(desktop))]
    {
        tauri::Builder::default()
            .manage(AppState {
                upload_dir,
                auth_token,
            })
            .plugin(tauri_plugin_opener::init())
            .invoke_handler(tauri::generate_handler![
                greet,
                get_auth_token,
                get_upload_dir,
                set_upload_dir
            ])
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
}
