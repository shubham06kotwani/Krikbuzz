"use client";
import { memo, useMemo, useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import { useMatchStore } from "@/store/matchStore";
import type { BallDTO } from "@krikbuzz/shared";

const INITIAL_VISIBLE = 24;
const LOAD_STEP = 24;

function badgeStyle(ball: BallDTO): string {
  if (ball.isWicket) {
    return "bg-rose-600 text-white";
  }
  if (ball.runs === 6) {
    return "bg-orange-500 text-white";
  }
  if (ball.runs === 4) {
    return "bg-cyan-600 text-white";
  }
  if (!ball.isLegal) {
    return "bg-amber-100 text-amber-800 ring-1 ring-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-400/50";
  }
  if (ball.runs === 0) {
    return "bg-slate-200 text-slate-700 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-white/10";
  }
  return "bg-sky-100 text-sky-800 ring-1 ring-sky-300 dark:bg-sky-500/20 dark:text-sky-200 dark:ring-sky-400/40";
}

function badgeLabel(ball: BallDTO): string {
  if (ball.isWicket) return "W";
  if (ball.extraType === "wide") return `${ball.extras}wd`;
  if (ball.extraType === "no_ball") return `${ball.runs + ball.extras}nb`;
  return String(ball.runs);
}

function outcomeTag(ball: BallDTO): { label: string; className: string } | null {
  if (ball.isWicket) {
    return {
      label: `OUT${ball.wicketType ? ` · ${ball.wicketType}` : ""}`,
      className:
        "bg-rose-100 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30"
    };
  }
  if (ball.runs === 6) {
    return {
      label: "SIX",
      className:
        "bg-orange-100 text-orange-700 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30"
    };
  }
  if (ball.runs === 4) {
    return {
      label: "FOUR",
      className:
        "bg-cyan-100 text-cyan-800 ring-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:ring-cyan-500/30"
    };
  }
  if (ball.extraType === "wide") {
    return {
      label: "WIDE",
      className:
        "bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
    };
  }
  if (ball.extraType === "no_ball") {
    return {
      label: "NO BALL",
      className:
        "bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
    };
  }
  return null;
}

export const BallFeed = memo(function BallFeed() {
  const balls = useMatchStore((state) => state.balls);
  const summary = useMatchStore((state) => state.summary);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  // Single-pass O(N) over totals map instead of nested filter() inside map()
  const overTotals = useMemo(() => {
    const totals = new Map<string, { runs: number; wickets: number }>();
    for (const ball of balls) {
      const key = `${ball.innings}:${ball.over}`;
      const existing = totals.get(key) ?? { runs: 0, wickets: 0 };
      existing.runs += ball.runs + ball.extras;
      if (ball.isWicket) {
        existing.wickets += 1;
      }
      totals.set(key, existing);
    }
    return totals;
  }, [balls]);

  if (balls.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-white/10 dark:bg-[#101726]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#1d4ed8] dark:bg-blue-500/15 dark:text-sky-400">
          <span className="h-3 w-3 rounded-full bg-[#1d4ed8] dark:bg-sky-400" />
        </div>
        <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
          Waiting for the next delivery
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Live English ball-by-ball commentary will stream here automatically.
        </p>
      </div>
    );
  }

  const visibleBalls = balls.slice(0, visibleCount);
  const hasMore = balls.length > visibleCount;

  return (
    <div className="space-y-3">
      {summary && summary.highlights.length > 0 ? (
        <section
          aria-label="Innings highlights"
          className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4 shadow-sm dark:border-blue-500/35 dark:from-blue-500/15 dark:to-[#101726]"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1e40af] dark:text-sky-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Innings {summary.innings} Highlights
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
            {summary.highlights.map((line, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ul aria-label="Ball by ball commentary" className="space-y-2.5">
        {visibleBalls.map((ball, index) => {
          const prevBall = visibleBalls[index - 1];
          const isOverBreak = prevBall && prevBall.over !== ball.over;
          const overStat = isOverBreak
            ? overTotals.get(`${ball.innings}:${ball.over}`)
            : null;
          const tag = outcomeTag(ball);

          return (
            <li key={ball.seq} className="space-y-2.5">
              {isOverBreak && overStat ? (
                <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2 text-xs dark:border-white/10 dark:bg-[#162036]">
                  <span className="font-extrabold uppercase tracking-wider text-[#1e40af] dark:text-sky-300">
                    End of Over {ball.over + 1}
                  </span>
                  <span className="font-bold tabular-nums text-slate-800 dark:text-slate-200">
                    {overStat.runs} {overStat.runs === 1 ? "run" : "runs"}
                    {overStat.wickets > 0
                      ? ` · ${overStat.wickets} ${overStat.wickets === 1 ? "wkt" : "wkts"}`
                      : ""}
                  </span>
                </div>
              ) : null}

              <article
                className={`rounded-2xl border p-3.5 ${
                  index === 0 ? "anim-pop" : ""
                } ${
                  ball.isWicket
                    ? "border-rose-200 bg-rose-50/70 dark:border-rose-500/35 dark:bg-rose-950/20"
                    : ball.runs === 6
                      ? "border-orange-200 bg-orange-50/75 dark:border-orange-500/35 dark:bg-orange-950/20"
                      : ball.runs === 4
                        ? "border-cyan-200 bg-cyan-50/70 dark:border-cyan-500/35 dark:bg-cyan-950/20"
                        : "border-slate-200 bg-white dark:border-white/10 dark:bg-[#101726]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1 pt-0.5">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold ${badgeStyle(ball)}`}
                    >
                      {badgeLabel(ball)}
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                      {ball.over}.{ball.ballInOver}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {ball.bowler}{" "}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            to
                          </span>{" "}
                          {ball.batter}
                        </p>
                        {tag ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${tag.className}`}
                          >
                            {tag.label}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                        #{ball.seq}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200">
                      {ball.commentary ??
                        (ball.isWicket
                          ? `OUT! ${ball.bowler} to ${ball.batter}, ${ball.wicketType ?? "wicket"}!`
                          : `${ball.runs + ball.extras} run${ball.runs + ball.extras === 1 ? "" : "s"}. ${ball.bowler} to ${ball.batter}.`)}
                    </p>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {hasMore ? (
        <button
          type="button"
          onClick={() => setVisibleCount((prev) => prev + LOAD_STEP)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 shadow-sm hover:border-[#1d4ed8] hover:text-[#1d4ed8] dark:border-white/10 dark:bg-[#101726] dark:text-slate-300 dark:hover:border-sky-400 dark:hover:text-sky-300"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
          Show earlier balls ({balls.length - visibleCount} more)
        </button>
      ) : null}
    </div>
  );
});
