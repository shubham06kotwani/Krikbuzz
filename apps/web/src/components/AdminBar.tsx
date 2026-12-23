"use client";
import { useState } from "react";
import { Zap } from "lucide-react";
import { API_BASE } from "@/lib/api";

interface AdminBarProps {
  matchId: string;
  token: string | null;
  role: "fan" | "admin" | null;
}

export function AdminBar({ matchId, token, role }: AdminBarProps) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  if (role !== "admin" || !token) {
    return null;
  }

  async function triggerNextBall() {
    setLoading(true);
    setStatus(null);

    try {
      const response = await fetch(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/simulate`,
        {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setStatus(data.error ?? "Simulation failed.");
        return;
      }

      setStatus("Ball bowled.");
    } catch {
      setStatus("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-3 mt-3 flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2">
      <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
        <Zap className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Admin Controls</span>
        {status ? <span className="text-emerald-100">· {status}</span> : null}
      </div>

      <button
        type="button"
        onClick={triggerNextBall}
        disabled={loading}
        className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
      >
        {loading ? "Bowling..." : "Bowl Next Ball"}
      </button>
    </div>
  );
}