import { useState, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

const UPLOAD_DIR_STORAGE_KEY = "@sendizzi:desktop_upload_dir";

export function useUploadDir() {
  const [uploadDir, setUploadDir] = useState<string>("");
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function initUploadDir() {
      const savedDir = localStorage.getItem(UPLOAD_DIR_STORAGE_KEY);
      if (savedDir) {
        try {
          const synced = await invoke<string>("set_upload_dir", { path: savedDir });
          if (isMounted) setUploadDir(synced);
          return;
        } catch {
          // Saved folder no longer exists; fall back to backend default (Downloads)
          localStorage.removeItem(UPLOAD_DIR_STORAGE_KEY);
        }
      }

      try {
        const defaultDir = await invoke<string>("get_upload_dir");
        if (isMounted) setUploadDir(defaultDir);
      } catch (err: any) {
        if (isMounted) {
          setError(err?.toString() || "Não foi possível obter a pasta de destino.");
        }
      }
    }

    initUploadDir();
    return () => {
      isMounted = false;
    };
  }, []);

  const selectUploadDir = useCallback(async () => {
    setError(null);
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        defaultPath: uploadDir || undefined,
      });

      if (!selected || typeof selected !== "string") return;

      setIsUpdating(true);
      const updated = await invoke<string>("set_upload_dir", { path: selected });
      localStorage.setItem(UPLOAD_DIR_STORAGE_KEY, updated);
      setUploadDir(updated);
    } catch (err: any) {
      setError(err?.toString() || "Erro ao atualizar a pasta de destino.");
    } finally {
      setIsUpdating(false);
    }
  }, [uploadDir]);

  return { uploadDir, isUpdating, error, selectUploadDir };
}
