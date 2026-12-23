"use client";
import { useEffect, useState } from "react";

interface NetworkInfo {
  effectiveType?: "slow-2g" | "2g" | "3g" | "4g";
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

const PREF_KEY = "krikbuzz:low-data-manual";

export function useNetworkMode() {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [autoSlowNetwork, setAutoSlowNetwork] = useState(false);
  const [manualOverride, setManualOverride] = useState<boolean | null>(null);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const saved = localStorage.getItem(PREF_KEY);
    if (saved === "true") {
      setManualOverride(true);
    }
    if (saved === "false") {
      setManualOverride(false);
    }

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const connection = (navigator as Navigator & { connection?: NetworkInfo })
      .connection;

    const evaluateConnection = () => {
      if (!connection) {
        return;
      }
      const isSlow =
        connection.saveData === true ||
        connection.effectiveType === "slow-2g" ||
        connection.effectiveType === "2g";
      setAutoSlowNetwork(isSlow);
    };

    evaluateConnection();
    connection?.addEventListener?.("change", evaluateConnection);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      connection?.removeEventListener?.("change", evaluateConnection);
    };
  }, []);

  const lowDataMode = manualOverride ?? autoSlowNetwork;

  const toggleLowDataMode = () => {
    const next = !lowDataMode;
    setManualOverride(next);
    localStorage.setItem(PREF_KEY, String(next));
  };

  return {
    isOnline,
    autoSlowNetwork,
    lowDataMode,
    toggleLowDataMode
  };
}