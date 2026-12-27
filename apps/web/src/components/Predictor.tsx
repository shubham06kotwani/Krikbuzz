"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Target } from "lucide-react";
import type { PredictionBucket } from "@krikbuzz/shared";
import { useMatchStore } from "@/store/matchStore";
import { API_BASE } from "@/lib/api";

const BUCKETS: { key: PredictionBucket; hint: string }[] = [
  { key: "0-5", hint: "Tight over" },
  { key: "6-10", hint: "Balanced" },
  { key: "11+", hint: "Big over" }
];

interface PredictorProps {
  matchId: string;
  token: string | null;
}

export function Predictor({ matchId, token }: PredictorProps) {
  const scoreboard = useMatchStore((state) => state.scoreboard);
  const [selected, setSelected] = useState<PredictionBucket | null>(null);
  const [submittedKey, setSubmittedKey] = useState<{
    innings: number;
    over: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currentOver = scoreboard ? Math.floor(scoreboard.legalBalls / 6) : 0;
  const targetOver = currentOver + 1;
  const alreadyPredicted =
    submittedKey?.innings === scoreboard?.innings &&
    submittedKey?.over === targetOver;

  async function submitPrediction() {
    if (!selected || !scoreboard || !token) {
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/predictions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            innings: scoreboard.innings,
            over: targetOver,
            bucket: selected
          })
        }
      );

      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save prediction.");
        return;
      }

      setSubmittedKey({ innings: scoreboard.innings, over: targetOver });
      setMessage(`Locked in ${selected} runs for Over ${targetOver + 1}.`);
    } catch {
      setError("Network error while submitting prediction.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-label="Over run predictor"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131a22] dark:shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#009270]/10 to-transparent px-4 py-3 dark:border-white/10 dark:from-[#009270]/20">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-[#009270] dark:text-emerald-400" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Predict Over {targetOver + 1}
          </h2>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-[#007a5e] ring-1 ring-emerald-200/70 dark:bg-white/5 dark:text-emerald-300 dark:ring-white/10">
          +10 exact · +3 close
        </span>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-3 gap-2">
          {BUCKETS.map((bucket) => {
            const isActive = selected === bucket.key;
            return (
              <button
                key={bucket.key}
                type="button"
                disabled={alreadyPredicted || !token}
                aria-pressed={isActive}
                onClick={() => setSelected(bucket.key)}
                className={`rounded-xl border px-2 py-3 text-center transition ${
                  isActive
                    ? "border-[#009270] bg-[#009270]/10 text-[#00694f] shadow-sm shadow-[#009270]/20 dark:bg-[#009270]/20 dark:text-white"
                    : "border-slate-200 bg-slate-50 text-slate-800 hover:border-[#009270]/50 hover:bg-emerald-50/40 dark:border-white/10 dark:bg-[#0b1015] dark:text-slate-200 dark:hover:border-white/25 dark:hover:bg-white/5"
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <span className="block text-base font-extrabold tabular-nums">
                  {bucket.key}
                </span>
                <span className="mt-0.5 block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {bucket.hint}
                </span>
              </button>
            );
          })}
        </div>

        {!token ? (
          <Link
            href="/login"
            className="mt-3.5 block w-full rounded-xl bg-emerald-50 py-2.5 text-center text-xs font-bold text-[#007a5e] ring-1 ring-emerald-200 transition hover:bg-emerald-100 dark:bg-white/5 dark:text-emerald-300 dark:ring-white/10 dark:hover:bg-white/10"
          >
            Log in to lock your prediction →
          </Link>
        ) : (
          <button
            type="button"
            onClick={submitPrediction}
            disabled={!selected || loading || alreadyPredicted || !scoreboard}
            className="mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#009270] py-2.5 text-sm font-bold text-white shadow-md shadow-[#009270]/25 transition hover:bg-[#00a881] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {alreadyPredicted ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Locked for Over {targetOver + 1}
              </>
            ) : loading ? (
              "Locking in..."
            ) : (
              "Lock Prediction"
            )}
          </button>
        )}

        {message ? (
          <p
            role="status"
            className="mt-2.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#007a5e] ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20"
          >
            {message}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="mt-2.5 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20"
          >
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
