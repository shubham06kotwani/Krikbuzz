"use client";
import { memo, useMemo } from "react";
import { BarChart3, Flame, PieChart, TrendingUp } from "lucide-react";
import { useMatchStore } from "@/store/matchStore";

interface OverStat {
  over: number;
  runs: number;
  wickets: number;
  cumRuns: number;
  legalBalls: number;
}

export const MatchAnalytics = memo(function MatchAnalytics() {
  const balls = useMatchStore((state) => state.balls);
  const innings = useMatchStore((state) => state.scoreboard?.innings ?? 1);

  const analytics = useMemo(() => {
    const chronological = balls
      .filter((b) => b.innings === innings)
      .slice()
      .sort((a, b) => a.seq - b.seq);

    if (chronological.length === 0) {
      return null;
    }

    const overMap = new Map<number, { runs: number; wickets: number; legalBalls: number }>();
    let dots = 0;
    let onesTwosThrees = 0;
    let fours = 0;
    let sixes = 0;
    let extrasCount = 0;

    for (const ball of chronological) {
      const entry = overMap.get(ball.over) ?? { runs: 0, wickets: 0, legalBalls: 0 };
      entry.runs += ball.runs + ball.extras;
      if (ball.isWicket) {
        entry.wickets += 1;
      }
      if (ball.isLegal) {
        entry.legalBalls += 1;
      }
      overMap.set(ball.over, entry);

      if (ball.extras > 0 || ball.extraType !== null) {
        extrasCount += 1;
      } else if (ball.runs === 0) {
        dots += 1;
      } else if (ball.runs === 4) {
        fours += 1;
      } else if (ball.runs === 6) {
        sixes += 1;
      } else {
        onesTwosThrees += 1;
      }
    }

    const sortedOvers = [...overMap.entries()].sort((a, b) => a[0] - b[0]);
    let runningTotal = 0;
    const overs: OverStat[] = sortedOvers.map(([over, stat]) => {
      runningTotal += stat.runs;
      return {
        over,
        runs: stat.runs,
        wickets: stat.wickets,
        cumRuns: runningTotal,
        legalBalls: stat.legalBalls
      };
    });

    const maxOverRuns = Math.max(6, ...overs.map((o) => o.runs));
    const maxCumRuns = Math.max(10, runningTotal);

    const calcPhase = (start: number, end: number) => {
      let runs = 0;
      let legal = 0;
      let wkts = 0;
      for (const o of overs) {
        if (o.over >= start && o.over <= end) {
          runs += o.runs;
          legal += o.legalBalls;
          wkts += o.wickets;
        }
      }
      return {
        runs,
        wkts,
        rr: legal > 0 ? Number((runs / (legal / 6)).toFixed(2)) : 0,
        active: legal > 0
      };
    };

    const totalBalls = chronological.length;
    const breakdown = [
      { label: "Dots", count: dots, color: "bg-slate-400 dark:bg-slate-500" },
      { label: "1s–3s", count: onesTwosThrees, color: "bg-sky-500" },
      { label: "4s", count: fours, color: "bg-emerald-600" },
      { label: "6s", count: sixes, color: "bg-slate-600" },
      { label: "Extras", count: extrasCount, color: "bg-slate-500" }
    ].map((item) => ({
      ...item,
      pct: Math.round((item.count / totalBalls) * 100)
    }));

    return {
      overs,
      maxOverRuns,
      maxCumRuns,
      totalBalls,
      breakdown,
      boundaryRunsPct:
        runningTotal > 0
          ? Math.round(((fours * 4 + sixes * 6) / runningTotal) * 100)
          : 0,
      fours,
      sixes,
      phases: [
        { name: "Powerplay (1–6)", ...calcPhase(0, 5), color: "bg-emerald-600" },
        { name: "Middle (7–15)", ...calcPhase(6, 14), color: "bg-[#009270]" },
        { name: "Death (16–20)", ...calcPhase(15, 19), color: "bg-slate-600" }
      ]
    };
  }, [balls, innings]);

  if (!analytics) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-white/10 dark:bg-[#131a22]">
        <BarChart3 className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
        <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
          Analytics warming up
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Runs per over, score progression, and scoring breakdown appear once balls are bowled.
        </p>
      </div>
    );
  }

  const chartW = 520;
  const chartH = 160;
  const padX = 28;
  const padY = 18;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;

  const pointCount = analytics.overs.length;
  const getX = (index: number) =>
    padX + (pointCount <= 1 ? innerW / 2 : (index / (pointCount - 1)) * innerW);
  const getY = (val: number) =>
    padY + innerH - (val / analytics.maxCumRuns) * innerH;

  const linePath = analytics.overs
    .map((o, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(o.cumRuns).toFixed(1)}`)
    .join(" ");

  const areaPath =
    analytics.overs.length > 0
      ? `${linePath} L ${getX(pointCount - 1).toFixed(1)} ${(padY + innerH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padY + innerH).toFixed(1)} Z`
      : "";

  const maxPhaseRR = Math.max(8, ...analytics.phases.map((p) => p.rr));

  return (
    <div className="space-y-4">
      {/* KPI summary row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-[#131a22]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Boundaries
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
            {analytics.fours}×4 · {analytics.sixes}×6
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-[#131a22]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Boundary %
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-600 dark:text-slate-400">
            {analytics.boundaryRunsPct}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-[#131a22]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Overs Analysed
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {analytics.overs.length}
          </p>
        </div>
      </div>

      {/* Runs per Over */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131a22]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <BarChart3 className="h-4 w-4 text-[#009270] dark:text-emerald-400" aria-hidden="true" />
            Runs per Over
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Wicket
          </span>
        </div>

        <div className="cricket-scroll overflow-x-auto p-4">
          <div className="flex h-44 min-w-[320px] items-end gap-2">
            {analytics.overs.map((over) => {
              const heightPct = Math.max(8, Math.round((over.runs / analytics.maxOverRuns) * 100));
              const barColor =
                over.runs >= 12
                  ? "bg-gradient-to-t from-slate-600 to-slate-400"
                  : over.runs >= 7
                    ? "bg-gradient-to-t from-[#009270] to-emerald-400"
                    : "bg-gradient-to-t from-emerald-600 to-emerald-400";

              return (
                <div
                  key={over.over}
                  title={`Over ${over.over + 1}: ${over.runs} runs, ${over.wickets} wicket${over.wickets === 1 ? "" : "s"}`}
                  className="group flex flex-1 flex-col items-center gap-1.5"
                >
                  <div className="flex flex-col items-center gap-0.5">
                    {over.wickets > 0 ? (
                      <div className="flex gap-0.5">
                        {Array.from({ length: over.wickets }).map((_, idx) => (
                          <span
                            key={idx}
                            className="flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-extrabold text-white shadow-sm"
                          >
                            W
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <span className="text-[10px] font-bold tabular-nums text-slate-600 dark:text-slate-300">
                      {over.runs}
                    </span>
                  </div>

                  <div className="flex h-28 w-full items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[34px] rounded-t-lg ${barColor}`}
                    />
                  </div>

                  <span className="text-[10px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                    {over.over + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Score Progression */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131a22]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <TrendingUp className="h-4 w-4 text-sky-600 dark:text-emerald-400" aria-hidden="true" />
            Score Progression
          </div>
          <span className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
            Total {analytics.maxCumRuns}
          </span>
        </div>

        <div className="p-4">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-44 w-full"
            role="img"
            aria-label="Cumulative runs progression chart"
          >
            <defs>
              <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#009270" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#009270" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {[0, 0.5, 1].map((step) => {
              const y = padY + innerH * (1 - step);
              return (
                <g key={step}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={chartW - padX}
                    y2={y}
                    className="stroke-slate-200 dark:stroke-white/10"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padX - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[9px] tabular-nums"
                  >
                    {Math.round(analytics.maxCumRuns * step)}
                  </text>
                </g>
              );
            })}

            {areaPath ? <path d={areaPath} fill="url(#scoreGrad)" /> : null}
            {linePath ? (
              <path
                d={linePath}
                fill="none"
                stroke="#009270"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {analytics.overs.map((over, i) => (
              <g key={over.over}>
                <circle
                  cx={getX(i)}
                  cy={getY(over.cumRuns)}
                  r={over.wickets > 0 ? 5.5 : 3.5}
                  className={
                    over.wickets > 0
                      ? "fill-rose-500 stroke-white dark:stroke-[#131a22]"
                      : "fill-[#009270] stroke-white dark:stroke-[#131a22]"
                  }
                  strokeWidth="1.5"
                >
                  <title>
                    Over {over.over + 1}: {over.cumRuns} total ({over.wickets}w)
                  </title>
                </circle>
              </g>
            ))}
          </svg>
        </div>
      </section>

      {/* Scoring Breakdown & Phase Rates */}
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#131a22]">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <PieChart className="h-4 w-4 text-slate-600" aria-hidden="true" />
            Ball Breakdown
          </div>

          <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
            {analytics.breakdown.map((seg) =>
              seg.count > 0 ? (
                <div
                  key={seg.label}
                  style={{ width: `${(seg.count / analytics.totalBalls) * 100}%` }}
                  className={seg.color}
                  title={`${seg.label}: ${seg.count} balls (${seg.pct}%)`}
                />
              ) : null
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {analytics.breakdown.map((seg) => (
              <div
                key={seg.label}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-white/5"
              >
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <span className={`h-2.5 w-2.5 rounded-full ${seg.color}`} />
                  {seg.label}
                </span>
                <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                  {seg.count} <span className="text-[10px] font-normal text-slate-400">({seg.pct}%)</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#131a22]">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Flame className="h-4 w-4 text-slate-600" aria-hidden="true" />
            Phase Run Rates
          </div>

          <div className="mt-3 space-y-3">
            {analytics.phases.map((phase) => (
              <div key={phase.name}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {phase.name}
                  </span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                    {phase.active ? `${phase.rr.toFixed(2)} RR · ${phase.runs}/${phase.wkts}` : "Upcoming"}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                  <div
                    style={{
                      width: `${phase.active ? Math.min(100, (phase.rr / maxPhaseRR) * 100) : 0}%`
                    }}
                    className={`h-full rounded-full ${phase.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
});
