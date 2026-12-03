use axum::{http::StatusCode, Json};
use serde::Deserialize;
use crate::logger;

#[derive(Deserialize)]
pub struct FrontendLogPayload {
    pub level: String,
    pub message: String,
}

pub async fn receive_frontend_log(Json(payload): Json<FrontendLogPayload>) -> StatusCode {
    logger::write_log("frontend", &payload.level, &payload.message);
    StatusCode::NO_CONTENT
}
