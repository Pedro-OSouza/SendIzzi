import { getBaseUrl } from "./api";

const LOCAL_LOGS_KEY = "@sendizzi:frontend_logs";
const MAX_LOCAL_LOGS = 200;

type LogLevel = "INFO" | "WARN" | "ERROR";

function saveLocalLog(entry: string) {
  try {
    const raw = localStorage.getItem(LOCAL_LOGS_KEY);
    const logs: string[] = raw ? JSON.parse(raw) : [];
    logs.push(entry);
    if (logs.length > MAX_LOCAL_LOGS) {
      logs.splice(0, logs.length - MAX_LOCAL_LOGS);
    }
    localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage quota or serialization errors
  }
}

function sendLog(level: LogLevel, message: string, data?: unknown) {
  const details = data !== undefined ? ` | ${JSON.stringify(data)}` : "";
  const fullMessage = `${message}${details}`;
  const entry = `[${new Date().toISOString()}] [${level}] ${fullMessage}`;

  if (level === "ERROR") {
    console.error(entry);
  } else if (level === "WARN") {
    console.warn(entry);
  } else {
    console.log(entry);
  }

  saveLocalLog(entry);

  const baseUrl = getBaseUrl();
  fetch(`${baseUrl}/logs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ level, message: fullMessage }),
  }).catch(() => {
    // Ignore network errors when backend is unreachable
  });
}

export const logger = {
  info: (message: string, data?: unknown) => sendLog("INFO", message, data),
  warn: (message: string, data?: unknown) => sendLog("WARN", message, data),
  error: (message: string, data?: unknown) => sendLog("ERROR", message, data),
};
