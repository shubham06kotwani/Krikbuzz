"use client";
import { Trophy } from "lucide-react";
import { useMatchStore } from "@/store/matchStore";

export function Leaderboard() {
  const entries = useMatchStore((state) => state.leaderboard);

  return (
    <section
      aria-label="Prediction leaderboard"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131a22] dark:shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Trophy className="h-4 w-4 text-slate-500" aria-hidden="true" />
          Fan Leaderboard
        </div>
        <span className="text-[11px] font-semibold text-slate-400">
          {entries.length > 0 ? `Top ${entries.length}` : "Live"}
        </span>
      </div>

      <div className="p-3">
        {entries.length === 0 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-6 text-center dark:bg-[#0b1015]/70">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              No scored predictions yet
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Lock a prediction before the next over begins.
            </p>
          </div>
        ) : (
          <ol className="space-y-1.5">
            {entries.map((entry, index) => (
              <li
                key={entry.userId}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                  index === 0
                    ? "bg-slate-50 ring-1 ring-slate-300/80 dark:bg-slate-500/10 dark:ring-slate-400/30"
                    : "bg-slate-50 ring-1 ring-slate-200/60 dark:bg-[#0b1015]/80 dark:ring-white/5"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                      index === 0
                        ? "bg-slate-400 text-slate-950"
                        : index === 1
                          ? "bg-slate-300 text-slate-900 dark:bg-slate-200 dark:text-zinc-950"
                          : index === 2
                            ? "bg-slate-700 text-white"
                            : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                    {entry.name}
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 font-bold tabular-nums text-[#007a5e] dark:bg-emerald-500/15 dark:text-emerald-300">
                  {entry.points} pts
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
