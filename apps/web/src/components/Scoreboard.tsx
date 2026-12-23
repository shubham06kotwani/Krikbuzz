"use client";
import { useMatchStore } from "@/store/matchStore";

interface ScoreboardProps {
  title: string;
}

export function Scoreboard({ title }: ScoreboardProps) {
  const scoreboard = useMatchStore((state) => state.scoreboard);

  if (!scoreboard) {
    return (
      <section
        aria-label="Live scoreboard loading"
        className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-900/95 px-4 py-3 backdrop-blur"
      >
        <div className="h-4 w-44 animate-pulse rounded bg-zinc-800" />
        <div className="mt-2 h-8 w-32 animate-pulse rounded bg-zinc-800" />
      </section>
    );
  }

  return (
    <section
      aria-label="Live scoreboard"
      aria-live="polite"
      className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-900/95 px-4 py-3 backdrop-blur"
    >
      <div className="flex items-center justify-between">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-zinc-400">
          {title}
        </p>
        <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
          INN {scoreboard.innings}
        </span>
      </div>

      <div className="mt-1 flex items-baseline justify-between">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold tabular-nums text-white">
            {scoreboard.runs}/{scoreboard.wickets}
          </span>
          <span className="text-sm font-medium tabular-nums text-zinc-400">
            ({scoreboard.overs} ov)
          </span>
        </div>

        <div className="text-right">
          <span className="text-[11px] uppercase text-zinc-500">CRR </span>
          <span className="text-sm font-semibold tabular-nums text-zinc-200">
            {scoreboard.runRate.toFixed(2)}
          </span>
        </div>
      </div>
    </section>
  );
}