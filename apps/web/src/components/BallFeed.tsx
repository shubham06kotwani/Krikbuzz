"use client";
import { useMatchStore } from "@/store/matchStore";
import type { BallDTO } from "@krikbuzz/shared";

function badgeStyle(ball: BallDTO): string {
  if (ball.isWicket) {
    return "bg-rose-500 text-white";
  }
  if (ball.runs === 6) {
    return "bg-purple-500 text-white";
  }
  if (ball.runs === 4) {
    return "bg-emerald-500 text-zinc-950";
  }
  if (!ball.isLegal) {
    return "bg-amber-500/20 text-amber-300 border border-amber-500/40";
  }
  return "bg-zinc-800 text-zinc-200";
}

function badgeLabel(ball: BallDTO): string {
  if (ball.isWicket) {
    return "W";
  }
  if (ball.extraType === "wide") {
    return `${ball.extras}wd`;
  }
  if (ball.extraType === "no_ball") {
    return `${ball.runs + ball.extras}nb`;
  }
  return String(ball.runs);
}

export function BallFeed() {
  const balls = useMatchStore((state) => state.balls);

  if (balls.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 text-center text-sm text-zinc-400">
        Waiting for the next delivery...
      </div>
    );
  }

  return (
    <ul aria-label="Ball by ball commentary" className="space-y-2.5">
      {balls.map((ball) => (
        <li
          key={ball.seq}
          className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3"
        >
          <div className="flex items-start gap-3">
            <div className="flex flex-col items-center gap-1">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${badgeStyle(ball)}`}
              >
                {badgeLabel(ball)}
              </span>
              <span className="text-[11px] tabular-nums text-zinc-500">
                {ball.over}.{ball.ballInOver}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-zinc-100">
                  {ball.bowler} to {ball.batter}
                </p>
                <span className="text-[11px] tabular-nums text-zinc-500">
                  #{ball.seq}
                </span>
              </div>

              <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                {ball.commentary ??
                  (ball.isWicket
                    ? `Wicket! ${ball.wicketType ?? "Out"}.`
                    : `${ball.runs + ball.extras} run${ball.runs + ball.extras === 1 ? "" : "s"}.`)}
              </p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}