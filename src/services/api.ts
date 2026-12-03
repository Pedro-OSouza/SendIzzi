import { NetworkInfo } from "../types/network";

const STORAGE_KEY = "@sendizzi:api_base_url";
const TOKEN_STORAGE_KEY = "@sendizzi:auth_token";
const DEFAULT_DESKTOP_URL = "http://localhost:3000";

export const UNAUTHORIZED_MESSAGE =
  "Token inválido ou expirado. Escaneie o QR Code novamente.";

export interface ParsedQrData {
  url: string;
  token: string;
}

export const getBaseUrl = (): string => {
  return localStorage.getItem(STORAGE_KEY) || DEFAULT_DESKTOP_URL;
};

export const setBaseUrl = (url: string): void => {
  const sanitizedUrl = url.replace(/\/+$/, "");
  localStorage.setItem(STORAGE_KEY, sanitizedUrl);
};

export const getAuthToken = (): string => {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
};

export const setAuthToken = (token: string): void => {
  localStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
};

export const clearAuthToken = (): void => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
};

export function parseQrPayload(raw: string): ParsedQrData {
  const trimmed = raw.trim();
  let url = "";
  let token = "";

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        url?: string;
        baseUrl?: string;
        token?: string;
      };
      url = (parsed.url || parsed.baseUrl || "").trim();
      token = (parsed.token || "").trim();
    } catch {
      throw new Error("QR Code inválido. Formato JSON não reconhecido.");
    }
  } else if (trimmed.startsWith("http")) {
    try {
      const parsedUrl = new URL(trimmed);
      token = (parsedUrl.searchParams.get("token") || "").trim();
      parsedUrl.searchParams.delete("token");
      url = parsedUrl.toString().replace(/\/+$/, "");
    } catch {
      throw new Error("QR Code inválido. URL malformada.");
    }
  }

  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    throw new Error("QR Code inválido. A URL precisa começar com http:// ou https://");
  }

  if (!token) {
    throw new Error("QR Code inválido. Token de autenticação ausente.");
  }

  return { url, token };
}

function buildAuthHeaders(extra?: HeadersInit): HeadersInit {
  const token = getAuthToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const baseUrl = getBaseUrl();
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: buildAuthHeaders({
      "Content-Type": "application/json",
      ...options.headers,
    }),
  });

  if (response.status === 401) {
    throw new Error(UNAUTHORIZED_MESSAGE);
  }

  if (!response.ok) {
    throw new Error(`HTTP_ERROR_${response.status}`);
  }

  return response.json();
}

export async function fetchNetworkInfo(): Promise<NetworkInfo> {
  try {
    return await apiFetch<NetworkInfo>("/info");
  } catch (err: any) {
    if (err?.message === UNAUTHORIZED_MESSAGE) {
      throw err;
    }
    throw new Error("Erro ao consultar informações no servidor local!");
  }
}

export async function uploadFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const baseUrl = getBaseUrl();

  const response = await fetch(`${baseUrl}/upload`, {
    method: "POST",
    headers: buildAuthHeaders(),
    body: formData,
  });

  if (response.status === 401) {
    throw new Error(UNAUTHORIZED_MESSAGE);
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Erro no servidor: ${response.status}`);
  }

  return await response.text();
}
