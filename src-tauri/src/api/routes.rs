use std::path::PathBuf;
use std::sync::{Arc, OnceLock, RwLock};
use axum::{
    extract::{DefaultBodyLimit, FromRef},
    http::Method,
    middleware,
    routing::{get, post},
    Router,
};
use tower_http::cors::{Any, CorsLayer};
use crate::api::auth;
use crate::api::handlers::{health, info, logs, upload};

#[derive(Clone)]
pub struct ServerState {
    pub upload_dir: Arc<RwLock<PathBuf>>,
    pub auth_token: String,
    pub app_handle: Arc<OnceLock<tauri::AppHandle>>,
}

impl FromRef<ServerState> for Arc<RwLock<PathBuf>> {
    fn from_ref(state: &ServerState) -> Self {
        state.upload_dir.clone()
    }
}

pub fn create_router(
    upload_dir: Arc<RwLock<PathBuf>>,
    auth_token: String,
    app_handle: Arc<OnceLock<tauri::AppHandle>>,
) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::POST, Method::GET])
        .allow_headers(Any);

    let state = ServerState {
        upload_dir,
        auth_token,
        app_handle,
    };

    let protected_routes = Router::new()
        .route("/info", get(info::get_pc_info))
        .route(
            "/upload",
            post(upload::save_archive).layer(DefaultBodyLimit::max(500 * 1024 * 1024)),
        )
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            auth::require_auth,
        ));

    Router::new()
        .route("/status", get(health::status))
        .route("/logs", post(logs::receive_frontend_log))
        .merge(protected_routes)
        .with_state(state)
        .layer(cors)
}
