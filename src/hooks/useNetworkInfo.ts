import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { NetworkInfo } from "../types/network";
import { fetchNetworkInfo, setAuthToken } from "../services/api";

export function useNetworkingInfo() {
  const [data, setData] = useState<NetworkInfo | null>(null);
  const [token, setToken] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      try {
        const authToken = await invoke<string>("get_auth_token");
        setAuthToken(authToken);
        const info = await fetchNetworkInfo();
        if (isMounted) {
          setToken(authToken);
          setData(info);
          setError(null);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || "Erro ao consultar informações no servidor local!");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    load();
    return () => {
      isMounted = false;
    };
  }, []);

  return { data, token, isLoading, error };
}
