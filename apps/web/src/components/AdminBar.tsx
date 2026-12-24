"use client";
import { useState } from "react";
import { ShieldCheck, Zap } from "lucide-react";
import { API_BASE } from "@/lib/api";

interface AdminBarProps {
  matchId: string;
  token: string | null;
  role: "fan" | "admin" | null;
}

type Outcome = "0" | "1" | "2" | "4" | "6" | "wicket" | "wide" | "no_ball";

const QUICK_BALLS: { outcome: Outcome; label: string; style: string }[] = [
  {
    outcome: "0",
    label: "0",
    style:
      "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-[#070b14] dark:text-slate-200 dark:hover:bg-white/10"
  },
  {
    outcome: "1",
    label: "1",
    style:
      "border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200"
  },
  {
    outcome: "4",
    label: "4",
    style:
      "border-cyan-400 bg-cyan-600 text-white hover:bg-cyan-500"
  },
  {
    outcome: "6",
    label: "6",
    style:
      "border-orange-400 bg-orange-500 text-white hover:bg-orange-400"
  },
  {
    outcome: "wicket",
    label: "W",
    style:
      "border-rose-500 bg-rose-600 text-white hover:bg-rose-500"
  },
  {
    outcome: "wide",
    label: "Wd",
    style:
      "border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200"
  },
  {
    outcome: "no_ball",
    label: "NB",
    style:
      "border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200"
  }
];

export function AdminBar({ matchId, token, role }: AdminBarProps) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  if (role !== "admin" || !token) {
    return null;
  }

  async function triggerBall(outcome?: Outcome) {
    setLoading(true);
    setStatus(null);

    try {
      const response = await fetch(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/simulate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            ...(outcome ? { "Content-Type": "application/json" } : {})
          },
          ...(outcome ? { body: JSON.stringify({ outcome }) } : {})
        }
      );

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setStatus(data.error ?? "Simulation failed.");
        return;
      }

      setStatus(outcome ? `Bowled: ${outcome.toUpperCase()}` : "Random ball bowled!");
    } catch {
      setStatus("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-amber-300/80 bg-gradient-to-r from-amber-50 via-orange-50/50 to-white px-4 py-3 shadow-sm dark:border-amber-500/35 dark:from-amber-500/15 dark:via-orange-500/10 dark:to-[#101726]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800 dark:text-amber-300">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span>Umpire Panel</span>
          <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-950">
            ADMIN
          </span>
          {status ? (
            <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10">
              {status}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => void triggerBall()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1d4ed8] px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#2563eb] disabled:opacity-50"
        >
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          {loading ? "Bowling..." : "Random Ball"}
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Manual:
        </span>
        {QUICK_BALLS.map((item) => (
          <button
            key={item.outcome}
            type="button"
            disabled={loading}
            onClick={() => void triggerBall(item.outcome)}
            className={`min-w-[34px] rounded-lg border px-2 py-1 text-xs font-extrabold transition disabled:opacity-50 ${item.style}`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
