use axum::{
    extract::{Multipart, State},
    http::StatusCode,
};
use std::fs::{self, File};
use std::io::Write;
use std::path::Path;
use tauri_plugin_notification::NotificationExt;
use crate::api::routes::ServerState;
use crate::logger;

pub async fn save_archive(
    State(state): State<ServerState>,
    mut multipart: Multipart,
) -> Result<String, (StatusCode, String)> {
    let target_dir = {
        let guard = state.upload_dir.read().map_err(|_| {
            let msg = "Failed to read configured destination directory".to_string();
            logger::log_error(&msg);
            (StatusCode::INTERNAL_SERVER_ERROR, msg)
        })?;
        guard.clone()
    };

    if let Err(e) = fs::create_dir_all(&target_dir) {
        let msg = format!("Failed to prepare destination directory: {}", e);
        logger::log_error(&msg);
        return Err((StatusCode::INTERNAL_SERVER_ERROR, msg));
    }

    while let Ok(Some(field)) = multipart.next_field().await {
        let raw_name = field
            .file_name()
            .unwrap_or("recieved_arch.bin")
            .to_string();
        let safe_name = Path::new(&raw_name)
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("recieved_arch.bin")
            .to_string();

        let dest_path = target_dir.join(&safe_name);

        let bytes = field.bytes().await.map_err(|e| {
            let msg = format!("Error to read the bytes of the archive {}", e);
            logger::log_error(&msg);
            (StatusCode::BAD_REQUEST, msg)
        })?;

        let mut archive = File::create(&dest_path).map_err(|e| {
            let msg = format!("Erro to create archive in disk {}", e);
            logger::log_error(&msg);
            (StatusCode::INTERNAL_SERVER_ERROR, msg)
        })?;

        archive.write_all(&bytes).map_err(|e| {
            let msg = format!("Erro to write in archive {}", e);
            logger::log_error(&msg);
            (StatusCode::INTERNAL_SERVER_ERROR, msg)
        })?;

        logger::log_info(&format!("Archive saved in: {:?}", dest_path));

        let folder_name = target_dir
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("destino");

        if let Some(app_handle) = state.app_handle.get() {
            let _ = app_handle
                .notification()
                .builder()
                .title("SendIzzi - Arquivo recebido")
                .body(format!("{} salvo em {}", safe_name, folder_name))
                .show();
        }

        return Ok(format!("Archive '{}' recieved succesfully", safe_name));
    }

    let msg = "No one Archive sended!".to_string();
    logger::log_error(&msg);
    Err((StatusCode::BAD_REQUEST, msg))
}
