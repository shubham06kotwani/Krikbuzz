"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, Gauge, RefreshCw, WifiOff } from "lucide-react";
import type { BallDTO } from "@krikbuzz/shared";
import { useMatchStore } from "@/store/matchStore";

interface NetworkBannerProps {
  isOnline: boolean;
  lowDataMode: boolean;
  autoSlowNetwork: boolean;
  onToggleLowData: () => void;
  targetScore?: number | null;
}

function formatAge(timestamp: number | null): string {
  if (!timestamp) {
    return "not synced yet";
  }
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) {
    return `${seconds}s ago`;
  }
  return `${Math.floor(seconds / 60)}m ago`;
}

function miniChipClass(ball: BallDTO): string {
  if (ball.isWicket) return "bg-rose-600 text-white";
  if (ball.runs === 6) return "bg-orange-500 text-white";
  if (ball.runs === 4) return "bg-cyan-600 text-white";
  if (!ball.isLegal) return "bg-amber-400 text-slate-950";
  if (ball.runs === 0) return "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300";
  return "bg-sky-100 text-sky-800 dark:bg-sky-500/30 dark:text-sky-100";
}

function miniChipText(ball: BallDTO): string {
  if (ball.isWicket) return "W";
  if (ball.extraType === "wide") return "Wd";
  if (ball.extraType === "no_ball") return "Nb";
  if (ball.runs === 0) return "•";
  return String(ball.runs);
}

export const NetworkBanner = memo(function NetworkBanner({
  isOnline,
  lowDataMode,
  autoSlowNetwork,
  onToggleLowData,
  targetScore = null
}: NetworkBannerProps) {
  const status = useMatchStore((state) => state.status);
  const scoreboard = useMatchStore((state) => state.scoreboard);
  const balls = useMatchStore((state) => state.balls);
  const lastSyncedAt = useMatchStore((state) => state.lastSyncedAt);

  const [, setTick] = useState(0);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const lastWicketSeqRef = useRef<number>(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setTick((value) => value + 1);
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!alertsEnabled || typeof Notification === "undefined") {
      return;
    }
    const latest = balls[0];
    if (
      latest &&
      latest.isWicket &&
      latest.seq !== lastWicketSeqRef.current &&
      Notification.permission === "granted"
    ) {
      lastWicketSeqRef.current = latest.seq;
      new Notification("WICKET! — Krikbuzz Live", {
        body: `${latest.bowler} dismisses ${latest.batter}${latest.wicketType ? ` (${latest.wicketType})` : ""}! Score: ${scoreboard ? `${scoreboard.runs}-${scoreboard.wickets} (${scoreboard.overs})` : ""}`
      });
    }
  }, [balls, scoreboard, alertsEnabled]);

  async function toggleWicketAlerts() {
    if (alertsEnabled) {
      setAlertsEnabled(false);
      return;
    }
    if (typeof Notification === "undefined") {
      return;
    }
    if (Notification.permission === "granted") {
      setAlertsEnabled(true);
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      setAlertsEnabled(true);
    }
  }

  const offline = !isOnline || status === "offline";
  const reconnecting = isOnline && status === "reconnecting";
  const recent6 = useMemo(() => balls.slice(0, 6).reverse(), [balls]);
  const oversRemaining = scoreboard
    ? Math.max(0, (120 - scoreboard.legalBalls) / 6)
    : 0;
  const rrrValue =
    scoreboard && targetScore && oversRemaining > 0
      ? Math.max(0, (targetScore - scoreboard.runs) / oversRemaining)
      : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-[56px] z-20 border-b border-slate-200 bg-white dark:border-white/10 dark:bg-[#0c1220]"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2 text-xs">
        {/* Live status + sticky compact score ticker */}
        <div className="flex flex-wrap items-center gap-2.5">
          {offline ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              Offline · {formatAge(lastSyncedAt)}
            </span>
          ) : reconnecting ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-2.5 py-0.5 font-bold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Syncing...
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-extrabold text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
              LIVE
            </span>
          )}

          {scoreboard ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-extrabold tabular-nums text-slate-900 dark:text-white">
                {scoreboard.runs}-{scoreboard.wickets}
                <span className="ml-1 font-semibold text-slate-500 dark:text-slate-400">
                  ({scoreboard.overs})
                </span>
              </span>
              <span className="hidden text-[11px] font-semibold tabular-nums text-slate-600 sm:inline dark:text-slate-300">
                CRR <strong className="text-[#1e40af] dark:text-sky-400">{scoreboard.runRate.toFixed(2)}</strong>
              </span>
              <span className="hidden text-[11px] font-semibold tabular-nums text-slate-600 md:inline dark:text-slate-300">
                RRR <strong className="text-orange-600 dark:text-orange-400">{rrrValue !== null ? rrrValue.toFixed(2) : "—"}</strong>
              </span>

              {recent6.length > 0 ? (
                <div className="hidden items-center gap-1 sm:flex" aria-label="Recent 6 balls">
                  {recent6.map((ball) => (
                    <span
                      key={ball.seq}
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${miniChipClass(ball)}`}
                    >
                      {miniChipText(ball)}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Right controls: Wicket alerts + 2G mode */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void toggleWicketAlerts()}
            aria-pressed={alertsEnabled}
            title="Browser push notifications for wickets"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              alertsEnabled
                ? "bg-rose-100 text-rose-700 ring-1 ring-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-rose-500/40"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
            }`}
          >
            {alertsEnabled ? (
              <Bell className="h-3 w-3" aria-hidden="true" />
            ) : (
              <BellOff className="h-3 w-3" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {alertsEnabled ? "Alerts ON" : "Wicket Alerts"}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleLowData}
            aria-pressed={lowDataMode}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              lowDataMode
                ? "bg-amber-100 text-amber-800 ring-1 ring-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/50"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
            }`}
          >
            <Gauge className="h-3 w-3" aria-hidden="true" />
            {lowDataMode ? "2G ON" : "Low-Data"}
            {autoSlowNetwork && !lowDataMode ? " (Auto)" : ""}
          </button>
        </div>
      </div>
    </div>
  );
});
