use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

static LOG_LOCK: Mutex<()> = Mutex::new(());

fn get_logs_dir() -> PathBuf {
    let base = std::env::current_dir()
        .unwrap_or_else(|_| dirs::data_local_dir().unwrap_or_else(|| PathBuf::from(".")));
    let logs_dir = base.join("logs");
    let _ = fs::create_dir_all(&logs_dir);
    logs_dir
}

fn format_timestamp() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("{}", secs)
}

pub fn write_log(source: &str, level: &str, message: &str) {
    let _guard = LOG_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let logs_dir = get_logs_dir();
    let file_name = if source == "frontend" {
        "frontend.log"
    } else {
        "backend.log"
    };
    let log_path = logs_dir.join(file_name);
    let line = format!("[{}] [{}] [{}] {}\n", format_timestamp(), source.to_uppercase(), level.to_uppercase(), message);

    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&log_path) {
        let _ = file.write_all(line.as_bytes());
    }

    if level.eq_ignore_ascii_case("error") {
        eprint!("{}", line);
    } else {
        print!("{}", line);
    }
}

pub fn log_info(message: &str) {
    write_log("backend", "INFO", message);
}

pub fn log_error(message: &str) {
    write_log("backend", "ERROR", message);
}
