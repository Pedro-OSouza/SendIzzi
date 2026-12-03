use axum::{Json, http::StatusCode};
use local_ip_address::local_ip;
use serde::Serialize;

#[derive(Serialize)]
pub struct Info{
    pub ip: String,
    pub port: u16,
    pub name_pc: String,
}

pub async fn get_pc_info() -> Result<Json<Info>, (StatusCode, String)> {
    /* get pc ip address */
    let ip = local_ip().map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("Erro to get local ip {}", e)
        )
    })?;

    // get pc name
    let name = std::env::var("COMPUTERNAME").unwrap_or_else(|_| "PC Windows".to_string());

    Ok(Json(Info{
        ip: ip.to_string(),
        name_pc: name,
        port: 3000
    }))
}
