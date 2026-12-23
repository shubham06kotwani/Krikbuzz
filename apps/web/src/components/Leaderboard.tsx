"use client";
import { Trophy } from "lucide-react";
import { useMatchStore } from "@/store/matchStore";

export function Leaderboard() {
  const entries = useMatchStore((state) => state.leaderboard);

  return (
    <section
      aria-label="Prediction leaderboard"
      className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4"
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-white">
        <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
        Live Leaderboard
      </div>

      {entries.length === 0 ? (
        <p className="mt-3 py-4 text-center text-xs text-zinc-500">
          No scored predictions yet. Lock a guess before the next over.
        </p>
      ) : (
        <ol className="mt-3 space-y-2">
          {entries.map((entry, index) => (
            <li
              key={entry.userId}
              className="flex items-center justify-between rounded-lg bg-zinc-950/80 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                    index === 0
                      ? "bg-amber-400 text-zinc-950"
                      : index === 1
                        ? "bg-zinc-300 text-zinc-950"
                        : index === 2
                          ? "bg-amber-700 text-white"
                          : "bg-zinc-800 text-zinc-300"
                  }`}
                >
                  {index + 1}
                </span>
                <span className="font-medium text-zinc-100">{entry.name}</span>
              </div>
              <span className="font-semibold tabular-nums text-emerald-400">
                {entry.points} pts
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}