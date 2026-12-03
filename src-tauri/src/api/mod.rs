use std::path::PathBuf;
use std::sync::{Arc, OnceLock, RwLock};

pub mod auth;
pub mod handlers;
pub mod routes;

pub async fn start_server(
    upload_dir: Arc<RwLock<PathBuf>>,
    auth_token: String,
    app_handle: Arc<OnceLock<tauri::AppHandle>>,
) {
    let app = routes::create_router(upload_dir, auth_token, app_handle);

    let addr = "0.0.0.0:3000";
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Erro to set server in port 3000");

    println!("[SendIzzi] Server running in http://{}", addr);
    axum::serve(listener, app).await.unwrap();
}
