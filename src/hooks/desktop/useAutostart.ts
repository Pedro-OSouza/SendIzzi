import { useState, useEffect, useCallback } from "react";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";

export function useAutostart() {
  const [enabled, setEnabled] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    isEnabled()
      .then((value) => {
        if (isMounted) setEnabled(value);
      })
      .catch((err: any) => {
        if (isMounted) {
          setError(err?.toString() || "Não foi possível verificar o início automático.");
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const toggleAutostart = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      if (enabled) {
        await disable();
        setEnabled(false);
      } else {
        await enable();
        setEnabled(true);
      }
    } catch (err: any) {
      setError(err?.toString() || "Erro ao alterar inicialização automática.");
    } finally {
      setIsLoading(false);
    }
  }, [enabled]);

  return { enabled, isLoading, error, toggleAutostart };
}
