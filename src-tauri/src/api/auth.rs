use axum::{
    extract::{Request, State},
    http::{header, StatusCode},
    middleware::Next,
    response::Response,
};
use crate::api::routes::ServerState;
use crate::logger;

pub async fn require_auth(
    State(state): State<ServerState>,
    req: Request,
    next: Next,
) -> Result<Response, (StatusCode, String)> {
    let bearer_token = req
        .headers()
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .map(str::trim);

    let custom_token = req
        .headers()
        .get("x-sendizzi-token")
        .and_then(|value| value.to_str().ok())
        .map(str::trim);

    let provided = bearer_token.or(custom_token);

    match provided {
        Some(token) if token == state.auth_token => Ok(next.run(req).await),
        _ => {
            logger::log_error(&format!(
                "Unauthorized request blocked: {} {}",
                req.method(),
                req.uri()
            ));
            Err((
                StatusCode::UNAUTHORIZED,
                "Token inválido ou expirado. Escaneie o QR Code novamente.".to_string(),
            ))
        }
    }
}
