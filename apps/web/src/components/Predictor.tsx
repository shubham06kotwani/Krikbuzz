"use client";
import { useState } from "react";
import type { PredictionBucket } from "@krikbuzz/shared";
import { useMatchStore } from "@/store/matchStore";
import { API_BASE } from "@/lib/api";

const BUCKETS: PredictionBucket[] = ["0-5", "6-10", "11+"];

interface PredictorProps {
  matchId: string;
  token: string | null;
}

export function Predictor({ matchId, token }: PredictorProps) {
  const scoreboard = useMatchStore((state) => state.scoreboard);
  const [selected, setSelected] = useState<PredictionBucket | null>(null);
  const [submittedOver, setSubmittedOver] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currentOver = scoreboard ? Math.floor(scoreboard.legalBalls / 6) : 0;
  const targetOver = currentOver + 1;
  const alreadyPredicted = submittedOver === targetOver;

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
      });

      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save prediction.");
        return;
      }

      setSubmittedOver(targetOver);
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
      className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">
          Predict Over {targetOver + 1} Runs
        </h2>
        <span className="text-[11px] text-zinc-400">10 pts exact · 3 pts close</span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {BUCKETS.map((bucket) => {
          const isActive = selected === bucket;
          return (
            <button
              key={bucket}
              type="button"
              disabled={alreadyPredicted || !token}
              aria-pressed={isActive}
              onClick={() => setSelected(bucket)}
              className={`rounded-lg border py-2.5 text-sm font-semibold transition ${
                isActive
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                  : "border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-zinc-500"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {bucket}
            </button>
          );
        })}
      </div>

      {!token ? (
        <p className="mt-3 text-xs text-amber-300">Log in to place predictions.</p>
      ) : (
        <button
          type="button"
          onClick={submitPrediction}
          disabled={!selected || loading || alreadyPredicted || !scoreboard}
          className="mt-3 w-full rounded-lg bg-emerald-500 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {alreadyPredicted
            ? `Predicted for Over ${targetOver + 1}`
            : loading
              ? "Locking in..."
              : "Lock Prediction"}
        </button>
      )}

      {message ? (
        <p role="status" className="mt-2 text-xs text-emerald-400">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-rose-400">
          {error}
        </p>
      ) : null}
    </section>
  );
}