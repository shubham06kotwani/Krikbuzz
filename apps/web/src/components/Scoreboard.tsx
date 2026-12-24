"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Trophy } from "lucide-react";
import type { BallDTO } from "@krikbuzz/shared";
import { useMatchStore } from "@/store/matchStore";

interface ScoreboardProps {
  title: string;
  teamA?: string;
  teamB?: string;
  targetScore?: number | null;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function chipStyle(ball: BallDTO): string {
  if (ball.isWicket) {
    return "bg-rose-600 text-white ring-rose-400/50";
  }
  if (ball.runs === 6) {
    return "bg-orange-500 text-white ring-orange-400/50";
  }
  if (ball.runs === 4) {
    return "bg-cyan-600 text-white ring-cyan-400/50";
  }
  if (!ball.isLegal) {
    return "bg-amber-100 text-amber-800 ring-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-400/40";
  }
  if (ball.runs === 0) {
    return "bg-slate-200 text-slate-600 ring-slate-300 dark:bg-slate-700/80 dark:text-slate-300 dark:ring-white/10";
  }
  return "bg-sky-100 text-sky-800 ring-sky-300 dark:bg-sky-500/20 dark:text-sky-200 dark:ring-sky-400/40";
}

function chipLabel(ball: BallDTO): string {
  if (ball.isWicket) {
    return "W";
  }
  if (ball.extraType === "wide") {
    return "Wd";
  }
  if (ball.extraType === "no_ball") {
    return "Nb";
  }
  if (ball.runs === 0) {
    return "•";
  }
  return String(ball.runs);
}

function computeWinProbability(
  runs: number,
  wickets: number,
  legalBalls: number,
  runRate: number,
  recent12Runs: number,
  targetScore: number | null
): number {
  const wicketsInHand = Math.max(0, 10 - wickets);
  const oversRemaining = Math.max(0.1, (120 - legalBalls) / 6);

  if (targetScore !== null && targetScore > 0) {
    const runsNeeded = targetScore - runs;
    if (runsNeeded <= 0) {
      return 98;
    }
    if (wickets >= 10) {
      return 2;
    }
    const rrr = runsNeeded / oversRemaining;
    const raw =
      50 + (runRate - rrr) * 6.5 + (wicketsInHand - 5) * 4.5 + (recent12Runs - 14) * 0.6;
    return Math.round(Math.max(5, Math.min(95, raw)));
  }

  // First innings live momentum / win probability estimate
  const parRR = 8.0;
  const expectedWickets = (legalBalls / 120) * 5.5;
  const wicketBalance = expectedWickets - wickets;
  const raw =
    50 + (runRate - parRR) * 5.5 + wicketBalance * 6 + (recent12Runs - 14) * 0.7;
  return Math.round(Math.max(10, Math.min(90, raw)));
}

export const Scoreboard = memo(function Scoreboard({
  title,
  teamA,
  teamB,
  targetScore = null
}: ScoreboardProps) {
  const scoreboard = useMatchStore((state) => state.scoreboard);
  const balls = useMatchStore((state) => state.balls);

  const prevSeqRef = useRef<number>(0);
  const prevMilestoneRef = useRef<number>(0);
  const [pulseClass, setPulseClass] = useState<string>("");
  const [milestoneText, setMilestoneText] = useState<string | null>(null);

  const battingTeam = teamA ?? title.split(" vs ")[0] ?? "Team A";
  const bowlingTeam = teamB ?? title.split(" vs ")[1] ?? "Team B";

  useEffect(() => {
    if (!scoreboard) {
      return;
    }
    const latest = balls[0];
    if (!latest || latest.seq === prevSeqRef.current) {
      return;
    }
    prevSeqRef.current = latest.seq;

    let anim = "";
    if (latest.isWicket) {
      anim = "anim-wicket";
    } else if (latest.runs === 6) {
      anim = "anim-six";
    } else if (latest.runs === 4) {
      anim = "anim-four";
    }

    const milestone = Math.floor(scoreboard.runs / 50) * 50;
    if (milestone >= 50 && milestone > prevMilestoneRef.current) {
      prevMilestoneRef.current = milestone;
      setMilestoneText(`${milestone} up for ${battingTeam}!`);
      anim = anim || "anim-milestone";
      const clearM = setTimeout(() => setMilestoneText(null), 5000);
      setPulseClass(anim);
      const clearP = setTimeout(() => setPulseClass(""), 1100);
      return () => {
        clearTimeout(clearM);
        clearTimeout(clearP);
      };
    }

    if (anim) {
      setPulseClass(anim);
      const timer = setTimeout(() => setPulseClass(""), 1100);
      return () => clearTimeout(timer);
    }
  }, [balls, scoreboard, battingTeam]);

  const derived = useMemo(() => {
    if (!scoreboard) {
      return null;
    }
    const inningsBalls = balls.filter((b) => b.innings === scoreboard.innings);
    const currentOverIndex = Math.floor(scoreboard.legalBalls / 6);
    const thisOverBalls = inningsBalls
      .filter((b) => b.over === currentOverIndex)
      .slice()
      .reverse();
    const displayBalls =
      thisOverBalls.length > 0 ? thisOverBalls : inningsBalls.slice(0, 6).reverse();
    const recentOverRuns = displayBalls.reduce((sum, b) => sum + b.runs + b.extras, 0);
    const latestBall = inningsBalls[0];
    const last12Runs = inningsBalls
      .slice(0, 12)
      .reduce((sum, b) => sum + b.runs + b.extras, 0);
    return { thisOverBalls, displayBalls, recentOverRuns, latestBall, last12Runs };
  }, [balls, scoreboard]);

  if (!scoreboard || !derived) {
    return (
      <section
        aria-label="Live scoreboard loading"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#101726]"
      >
        <div className="h-4 w-56 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
        <div className="mt-4 h-12 w-40 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
        <div className="mt-4 h-3 w-full animate-pulse rounded-full bg-slate-200 dark:bg-white/10" />
      </section>
    );
  }

  const { thisOverBalls, displayBalls, recentOverRuns, latestBall, last12Runs } = derived;
  const projectedScore =
    scoreboard.legalBalls > 0 ? Math.round(scoreboard.runRate * 20) : null;

  const oversRemaining = Math.max(0, (120 - scoreboard.legalBalls) / 6);
  const rrrValue =
    targetScore && oversRemaining > 0
      ? Math.max(0, (targetScore - scoreboard.runs) / oversRemaining)
      : null;

  const battingWinProb = computeWinProbability(
    scoreboard.runs,
    scoreboard.wickets,
    scoreboard.legalBalls,
    scoreboard.runRate,
    last12Runs,
    targetScore
  );
  const bowlingWinProb = 100 - battingWinProb;

  const lastBallColor = latestBall
    ? latestBall.isWicket
      ? "text-rose-600 dark:text-rose-400"
      : latestBall.runs === 6
        ? "text-orange-600 dark:text-orange-400"
        : latestBall.runs === 4
          ? "text-cyan-700 dark:text-cyan-400"
          : "text-slate-600 dark:text-slate-300"
    : "text-slate-500 dark:text-slate-400";

  const lastBallHeadline = latestBall
    ? latestBall.isWicket
      ? "WICKET!"
      : latestBall.runs === 6
        ? "SIX!"
        : latestBall.runs === 4
          ? "FOUR!"
          : latestBall.extraType === "wide"
            ? "WIDE"
            : latestBall.extraType === "no_ball"
              ? "NO BALL"
              : `${latestBall.runs} ${latestBall.runs === 1 ? "RUN" : "RUNS"}`
    : "LIVE";

  return (
    <section
      aria-label="Live scoreboard"
      aria-live="polite"
      className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md shadow-slate-200/60 transition-colors dark:border-white/10 dark:bg-[#101726] dark:shadow-black/30 ${pulseClass}`}
    >
      {/* Match title strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-[#1d4ed8]/12 via-blue-50/40 to-transparent px-4 py-2.5 sm:px-5 dark:border-white/10 dark:from-[#1d4ed8]/25 dark:via-[#101726] dark:to-[#101726]">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded bg-[#1d4ed8] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            T20
          </span>
          <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
            {title}
          </p>
        </div>
        <span className="rounded-full bg-[#1d4ed8]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#1e40af] dark:bg-white/10 dark:text-sky-300">
          Innings {scoreboard.innings}
        </span>
      </div>

      {/* Milestone celebration banner */}
      {milestoneText ? (
        <div className="anim-milestone flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 px-4 py-1.5 text-xs font-extrabold text-slate-950">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          {milestoneText}
        </div>
      ) : null}

      <div className="p-4 sm:p-5">
        {/* Main score + live ball headline */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1d4ed8] to-blue-700 text-sm font-black tracking-wide text-white shadow-md shadow-[#1d4ed8]/25">
              {getInitials(battingTeam)}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {battingTeam}
                <span className="mx-1.5 text-slate-300 dark:text-slate-600">vs</span>
                <span className="text-slate-400 dark:text-slate-500">{bowlingTeam}</span>
              </p>
              <div className="mt-0.5 flex items-baseline gap-2.5">
                <span className="text-4xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-[42px] dark:text-white">
                  {scoreboard.runs}-{scoreboard.wickets}
                </span>
                <span className="text-base font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                  ({scoreboard.overs})
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <span
              key={latestBall?.seq ?? 0}
              className={`anim-pop text-lg font-black tracking-wide ${lastBallColor}`}
            >
              {lastBallHeadline}
            </span>
            {latestBall ? (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {latestBall.bowler} → {latestBall.batter}
              </span>
            ) : null}
          </div>
        </div>

        {/* Win Probability tug-of-war bar */}
        <div className="mt-4 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70 dark:bg-[#070b14]/80 dark:ring-white/10">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-blue-700 dark:text-sky-400">
              {battingTeam} · {battingWinProb}%
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Win Probability
            </span>
            <span className="text-orange-600 dark:text-orange-400">
              {bowlingWinProb}% · {bowlingTeam}
            </span>
          </div>
          <div
            role="meter"
            aria-label={`${battingTeam} win probability ${battingWinProb} percent`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={battingWinProb}
            className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
          >
            <div
              style={{ width: `${battingWinProb}%` }}
              className="h-full bg-gradient-to-r from-[#1d4ed8] to-sky-400 transition-all duration-700 ease-out"
            />
            <div
              style={{ width: `${bowlingWinProb}%` }}
              className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-700 ease-out"
            />
          </div>
        </div>

        {/* Stat pills: CRR, RRR, Projected, Last 12 */}
        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-blue-50/70 px-3 py-2 ring-1 ring-blue-200/70 dark:bg-[#070b14]/80 dark:ring-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              CRR
            </p>
            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-[#1e40af] dark:text-sky-400">
              {scoreboard.runRate.toFixed(2)}
            </p>
          </div>
          <div className="rounded-xl bg-orange-50/80 px-3 py-2 ring-1 ring-orange-200/80 dark:bg-[#070b14]/80 dark:ring-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              RRR
            </p>
            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-orange-700 dark:text-orange-400">
              {rrrValue !== null ? rrrValue.toFixed(2) : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200/70 dark:bg-[#070b14]/80 dark:ring-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Proj. (20 ov)
            </p>
            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
              {projectedScore ?? "—"}
            </p>
          </div>
          <div className="rounded-xl bg-sky-50/70 px-3 py-2 ring-1 ring-sky-200/70 dark:bg-[#070b14]/80 dark:ring-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Last 12 balls
            </p>
            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-sky-700 dark:text-sky-300">
              {last12Runs} runs
            </p>
          </div>
        </div>

        {/* This Over / Recent balls strip */}
        {displayBalls.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {thisOverBalls.length > 0 ? "This Over" : "Recent"}
              </span>
              <div className="flex items-center gap-1.5">
                {displayBalls.map((ball, i) => (
                  <span
                    key={ball.seq}
                    title={`${ball.over}.${ball.ballInOver}: ${ball.bowler} to ${ball.batter}`}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ring-1 ${chipStyle(ball)} ${
                      i === displayBalls.length - 1 ? "anim-pop" : ""
                    }`}
                  >
                    {chipLabel(ball)}
                  </span>
                ))}
              </div>
            </div>
            <span className="text-xs font-bold tabular-nums text-slate-600 dark:text-slate-300">
              {recentOverRuns} {recentOverRuns === 1 ? "run" : "runs"}
            </span>
          </div>
        ) : null}
      </div>
    </section>
  );
});
