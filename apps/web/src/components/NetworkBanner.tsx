"use client";
import { useEffect, useState } from "react";
import { Gauge, RefreshCw, WifiOff } from "lucide-react";
import { useMatchStore } from "@/store/matchStore";

interface NetworkBannerProps {
  isOnline: boolean;
  lowDataMode: boolean;
  autoSlowNetwork: boolean;
  onToggleLowData: () => void;
}

function formatAge(timestamp: number | null): string {
  if (!timestamp) {
    return "not synced yet";
  }
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) {
    return `${seconds}s ago`;
  }
  return `${Math.floor(seconds / 60)}m ago`;
}

export function NetworkBanner({
  isOnline,
  lowDataMode,
  autoSlowNetwork,
  onToggleLowData
}: NetworkBannerProps) {
  const status = useMatchStore((state) => state.status);
  const scoreboard = useMatchStore((state) => state.scoreboard);
  const lastSyncedAt = useMatchStore((state) => state.lastSyncedAt);

  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setTick((value) => value + 1);
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const offline = !isOnline || status === "offline";
  const reconnecting = isOnline && status === "reconnecting";

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
    >
      <div className="flex items-center gap-2">
        {offline ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-amber-400">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            Offline ·{" "}
            {scoreboard
              ? `Score from ${scoreboard.overs} ov (synced ${formatAge(lastSyncedAt)})`
              : "Waiting for signal"}
          </span>
        ) : reconnecting ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-sky-400">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Catching up missed balls...
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            Live
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={onToggleLowData}
        aria-pressed={lowDataMode}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition ${
          lowDataMode
            ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
            : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
        }`}
      >
        <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
        {lowDataMode ? "2G Mode ON" : "Low-Data"}
        {autoSlowNetwork && !lowDataMode ? " (Auto)" : ""}
      </button>
    </div>
  );
}