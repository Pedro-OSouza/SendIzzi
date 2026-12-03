import { useState, useEffect, useRef, ChangeEvent } from "react";
import { QrScannerView } from "./QrScannerView";
import {
  setBaseUrl,
  getBaseUrl,
  setAuthToken,
  getAuthToken,
  clearAuthToken,
  parseQrPayload,
  fetchNetworkInfo,
  uploadFile,
  UNAUTHORIZED_MESSAGE,
} from "../../services/api";
import { logger } from "../../services/logger";
import { NetworkInfo } from "../../types/network";

interface AndroidFileMeta {
  name: string;
  size: number;
}

interface SendIzziAndroidBridge {
  pickFile: () => void;
  getPendingFile: () => string | null;
  clearPendingFile: () => void;
  consumeDiagLogs: () => string;
  uploadPendingFile: (baseUrl: string, authToken: string) => void;
}

declare global {
  interface Window {
    SendIzziAndroid?: SendIzziAndroidBridge;
    __onAndroidFileSelected?: () => void;
    __onAndroidUploadResult?: (success: boolean, message: string) => void;
  }
}

const CONNECTED_KEY = "@sendizzi:is_connected";
const PC_INFO_KEY = "@sendizzi:pc_info";

function loadSavedPcInfo(): NetworkInfo | null {
  try {
    const raw = localStorage.getItem(PC_INFO_KEY);
    return raw ? (JSON.parse(raw) as NetworkInfo) : null;
  } catch {
    return null;
  }
}

function loadPendingAndroidFile(): AndroidFileMeta | null {
  try {
    const raw = window.SendIzziAndroid?.getPendingFile();
    return raw ? (JSON.parse(raw) as AndroidFileMeta) : null;
  } catch {
    return null;
  }
}

function flushAndroidDiagLogs() {
  try {
    const raw = window.SendIzziAndroid?.consumeDiagLogs();
    if (!raw) return;
    const entries = JSON.parse(raw) as Array<{ level?: string; message?: string }>;
    for (const entry of entries) {
      const msg = entry.message || "";
      if (entry.level === "ERROR") logger.error(msg);
      else if (entry.level === "WARN") logger.warn(msg);
      else logger.info(msg);
    }
  } catch {
    // Ignore parse errors
  }
}

export function MobileView() {
  const isAndroidNative = typeof window !== "undefined" && Boolean(window.SendIzziAndroid);

  const [isConnected, setIsConnected] = useState<boolean>(() => {
    return localStorage.getItem(CONNECTED_KEY) === "true";
  });
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  
  const [pcInfo, setPcInfo] = useState<NetworkInfo | null>(() => loadSavedPcInfo());
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [androidFile, setAndroidFile] = useState<AndroidFileMeta | null>(() =>
    loadPendingAndroidFile()
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Novos estados para o fluxo de Upload
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    flushAndroidDiagLogs();

    window.__onAndroidFileSelected = () => {
      flushAndroidDiagLogs();
      const pending = loadPendingAndroidFile();
      if (pending) {
        logger.info("Android file selected", pending);
        setAndroidFile(pending);
        setUploadStatus(null);
        setUploadError(null);
      }
    };

    window.__onAndroidUploadResult = (success: boolean, message: string) => {
      flushAndroidDiagLogs();
      setIsUploading(false);
      if (success) {
        logger.info("Android upload succeeded", { message });
        setUploadStatus(message);
        setAndroidFile(null);
      } else {
        logger.error("Android upload failed", { message });
        setUploadError(message);
      }
    };

    return () => {
      delete window.__onAndroidFileSelected;
      delete window.__onAndroidUploadResult;
    };
  }, []);

  useEffect(() => {
    if (!isConnected) return;

    logger.info("Restored mobile connection from storage", { pc: pcInfo?.name_pc });
    fetchNetworkInfo()
      .then((info) => {
        setPcInfo(info);
        localStorage.setItem(PC_INFO_KEY, JSON.stringify(info));
      })
      .catch((err) => {
        logger.warn("Background reconnect check failed after resume", { error: err?.message });
        if (err?.message === UNAUTHORIZED_MESSAGE) {
          setUploadError(UNAUTHORIZED_MESSAGE);
        }
      });
  }, []);

  const handleScanSuccess = async (scannedPayload: string) => {
    setIsConnecting(true);
    setConnectionError(null);

    try {
      const { url, token } = parseQrPayload(scannedPayload);
      setBaseUrl(url);
      setAuthToken(token);
      const info = await fetchNetworkInfo();
      
      localStorage.setItem(CONNECTED_KEY, "true");
      localStorage.setItem(PC_INFO_KEY, JSON.stringify(info));
      setPcInfo(info);
      setIsConnected(true);
      logger.info("Mobile connected to desktop", { url, pc: info.name_pc });
    } catch (err: any) {
      logger.error("Mobile connection failed", { error: err?.message });
      setConnectionError(
        err.message || "Falha ao conectar no Desktop."
      );
    } finally {
      setIsConnecting(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      logger.info("File selected", { name: file.name, size: file.size, type: file.type });
      setSelectedFile(file);
      setUploadStatus(null);
      setUploadError(null);
    }
  };

  const handlePickAndroidFile = () => {
    setUploadStatus(null);
    setUploadError(null);
    window.SendIzziAndroid?.pickFile();
  };

  const handleSendFile = async () => {
    if (isAndroidNative && androidFile) {
      setIsUploading(true);
      setUploadStatus(null);
      setUploadError(null);
      logger.info("Starting native Android upload", androidFile);
      window.SendIzziAndroid?.uploadPendingFile(getBaseUrl(), getAuthToken());
      return;
    }

    if (!selectedFile) return;

    setIsUploading(true);
    setUploadStatus(null);
    setUploadError(null);

    try {
      // Chama a rota /upload multipart do Axum
      logger.info("Starting file upload", { name: selectedFile.name, size: selectedFile.size });
      const responseMessage = await uploadFile(selectedFile);
      logger.info("File upload succeeded", { response: responseMessage });
      setUploadStatus(responseMessage);
      setSelectedFile(null); // Limpa o input após envio com sucesso
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err: any) {
      logger.error("File upload failed", { error: err?.message });
      console.error("Erro ao enviar arquivo:", err);
      setUploadError(err.message || "Erro ao transferir o arquivo para o PC.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleReconnect = () => {
    localStorage.removeItem(CONNECTED_KEY);
    localStorage.removeItem(PC_INFO_KEY);
    clearAuthToken();
    window.SendIzziAndroid?.clearPendingFile();
    setIsConnected(false);
    setConnectionError(null);
    setPcInfo(null);
    setSelectedFile(null);
    setAndroidFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setUploadStatus(null);
    setUploadError(null);
  };

  return (
    <main style={styles.mobileLayout}>
      <h1 style={styles.appTitle}>SendIzzi Mobile</h1>

      {!isConnected ? (
        <div style={styles.card}>
          {isConnecting ? (
            <p style={styles.connectingText}>Conectando ao backend Axum...</p>
          ) : (
            <QrScannerView onScanSuccess={handleScanSuccess} />
          )}
          {connectionError && <p style={styles.errorText}>{connectionError}</p>}
        </div>
      ) : (
        <div style={styles.card}>
          <div style={styles.successBadge}>
            <span style={styles.successIcon}>✓</span>
          </div>

          <h2 style={styles.successTitle}>Pareado com Sucesso!</h2>

          {/* CARD DE DEBUG - RETORNO DO AXUM /info */}
          {pcInfo && (
            <div style={styles.debugCard}>
              <p style={styles.debugTitle}><strong>Dados do Host:</strong></p>
              <p style={styles.debugText}><strong>PC:</strong> {pcInfo.name_pc}</p>
              <p style={styles.debugText}><strong>IP:</strong> {pcInfo.ip}</p>
              <p style={styles.debugText}><strong>Porta:</strong> {pcInfo.port}</p>
            </div>
          )}

          {/* ÁREA DE SELEÇÃO E UPLOAD DE ARQUIVO */}
          <div style={styles.uploadArea}>
            {isAndroidNative ? (
              <button
                type="button"
                style={{ ...styles.fileLabel, width: "100%" }}
                onClick={handlePickAndroidFile}
                disabled={isUploading}
              >
                {androidFile ? androidFile.name : "Escolher Arquivo"}
              </button>
            ) : (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  id="file-input"
                  style={{ display: "none" }}
                  onChange={handleFileChange}
                  disabled={isUploading}
                />

                <label htmlFor="file-input" style={styles.fileLabel}>
                  {selectedFile ? selectedFile.name : "Escolher Arquivo"}
                </label>
              </>
            )}

            {(selectedFile || androidFile) && (
              <button 
                style={styles.sendButton} 
                onClick={handleSendFile}
                disabled={isUploading}
              >
                {isUploading ? "Enviando..." : `Enviar para ${pcInfo?.name_pc || "Desktop"}`}
              </button>
            )}

            {/* FEEDBACKS DE UPLOAD */}
            {uploadStatus && (
              <p style={styles.uploadSuccessText}>{uploadStatus}</p>
            )}
            {uploadError && (
              <p style={styles.errorText}>{uploadError}</p>
            )}
          </div>

          <button style={styles.reconnectButton} onClick={handleReconnect}>
            Desconectar
          </button>
        </div>
      )}
    </main>
  );
}

const styles = {
  mobileLayout: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100vh",
    backgroundColor: "#11111b",
    color: "#cdd6f4",
    padding: "1rem",
    fontFamily: "system-ui, sans-serif",
  },
  appTitle: { fontSize: "1.5rem", color: "#89b4fa", marginBottom: "1rem" },
  card: {
    width: "100%",
    maxWidth: "360px",
    backgroundColor: "#1e1e2e",
    borderRadius: "16px",
    padding: "1.5rem",
    boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
    textAlign: "center" as const,
    border: "1px solid #313244",
  },
  connectingText: { color: "#a6adc8", padding: "1rem" },
  errorText: { color: "#f38ba8", fontSize: "0.85rem", marginTop: "0.75rem" },
  uploadSuccessText: { color: "#a6e3a1", fontSize: "0.85rem", marginTop: "0.75rem" },
  successBadge: {
    width: "48px",
    height: "48px",
    borderRadius: "50%",
    backgroundColor: "rgba(166, 227, 161, 0.15)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 0.75rem auto",
  },
  successIcon: { color: "#a6e3a1", fontSize: "1.5rem", fontWeight: "bold" as const },
  successTitle: { fontSize: "1.2rem", color: "#a6e3a1", marginBottom: "1rem" },
  debugCard: {
    backgroundColor: "#181825",
    borderRadius: "8px",
    padding: "0.75rem",
    textAlign: "left" as const,
    marginBottom: "1.25rem",
    border: "1px solid #45475a",
  },
  debugTitle: { color: "#89b4fa", fontSize: "0.85rem", marginBottom: "0.25rem" },
  debugText: { fontSize: "0.8rem", color: "#cdd6f4", margin: "0.15rem 0" },
  uploadArea: { width: "100%", marginBottom: "1rem" },
  fileLabel: {
    display: "block",
    padding: "0.75rem",
    backgroundColor: "#313244",
    color: "#cdd6f4",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "0.9rem",
    border: "1px dashed #89b4fa",
    whiteSpace: "nowrap" as const,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  sendButton: {
    width: "100%",
    backgroundColor: "#a6e3a1",
    color: "#11111b",
    border: "none",
    padding: "0.75rem",
    borderRadius: "8px",
    fontWeight: "bold" as const,
    marginTop: "0.5rem",
    cursor: "pointer",
  },
  reconnectButton: {
    width: "100%",
    backgroundColor: "transparent",
    color: "#f38ba8",
    border: "1px solid #f38ba8",
    padding: "0.5rem",
    borderRadius: "8px",
    fontSize: "0.85rem",
    cursor: "pointer",
  },
};