// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::{Arc, OnceLock, RwLock};

mod api;
mod logger;

#[tokio::main]
async fn main() {
    let upload_dir = Arc::new(RwLock::new(sendizzi_lib::default_upload_dir()));
    let auth_token = sendizzi_lib::load_or_create_auth_token();
    let app_handle_slot = Arc::new(OnceLock::new());

    let server_upload_dir = upload_dir.clone();
    let server_auth_token = auth_token.clone();
    let server_app_handle = app_handle_slot.clone();

    //subir server em thread separada
    tokio::spawn(async move {
        api::start_server(server_upload_dir, server_auth_token, server_app_handle).await;
    });

    sendizzi_lib::run_desktop(upload_dir, auth_token, app_handle_slot);
}
