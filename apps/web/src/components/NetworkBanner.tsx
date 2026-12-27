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
  if (ball.runs === 6) return "bg-slate-600 text-white";
  if (ball.runs === 4) return "bg-emerald-600 text-white";
  if (!ball.isLegal) return "bg-slate-400 text-slate-950";
  if (ball.runs === 0) return "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300";
  return "bg-emerald-100 text-sky-800 dark:bg-sky-500/30 dark:text-emerald-100";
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
  const [alertNotice, setAlertNotice] = useState<string | null>(null);
  const [wicketToast, setWicketToast] = useState<string | null>(null);
  const lastWicketSeqRef = useRef<number>(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setTick((value) => value + 1);
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!alertsEnabled) {
      return;
    }
    const latest = balls[0];
    if (!latest || !latest.isWicket || latest.seq <= lastWicketSeqRef.current) {
      return;
    }
    lastWicketSeqRef.current = latest.seq;
    const summary = `${latest.bowler} dismisses ${latest.batter}${latest.wicketType ? ` (${latest.wicketType})` : ""}! Score: ${scoreboard ? `${scoreboard.runs}-${scoreboard.wickets} (${scoreboard.overs})` : ""}`;

    setWicketToast(summary);

    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification("WICKET! — Krikbuzz Live", {
          body: summary,
          tag: `wicket-${latest.seq}`
        });
      } catch {
        // fallback to in-app toast already shown
      }
    }
  }, [balls, scoreboard, alertsEnabled]);

  useEffect(() => {
    if (!wicketToast) {
      return;
    }
    const toastTimer = setTimeout(() => setWicketToast(null), 5000);
    return () => clearTimeout(toastTimer);
  }, [wicketToast]);

  async function toggleWicketAlerts() {
    if (alertsEnabled) {
      setAlertsEnabled(false);
      setAlertNotice(null);
      return;
    }

    lastWicketSeqRef.current = balls[0]?.seq ?? 0;

    if (typeof Notification === "undefined") {
      setAlertsEnabled(true);
      setAlertNotice("In-app wicket alerts ON (browser notifications unsupported).");
      setTimeout(() => setAlertNotice(null), 4000);
      return;
    }

    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }

    setAlertsEnabled(true);
    if (permission === "granted") {
      try {
        new Notification("Wicket Alerts Enabled — Krikbuzz Live", {
          body: "You will be notified immediately whenever a wicket falls."
        });
      } catch {
        // ignore
      }
      setAlertNotice("Push + in-app wicket alerts ON.");
    } else {
      setAlertNotice("Browser push blocked — using in-app wicket alerts.");
    }
    setTimeout(() => setAlertNotice(null), 4500);
  }

  const offline = !isOnline || status === "offline";
  const reconnecting = isOnline && status === "reconnecting";
  const recent6 = useMemo(() => balls.slice(0, 6).reverse(), [balls]);
  const oversRemaining = scoreboard
    ? Math.max(0, (120 - scoreboard.legalBalls) / 6)
    : 0;
  const effectiveTarget = targetScore ?? scoreboard?.target ?? null;
  const rrrValue =
    scoreboard && effectiveTarget && oversRemaining > 0
      ? Math.max(0, (effectiveTarget - scoreboard.runs) / oversRemaining)
      : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-[56px] z-20 border-b border-slate-200 bg-white dark:border-white/10 dark:bg-[#0f161e]"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2 text-xs">
        {/* Live status + sticky compact score ticker */}
        <div className="flex flex-wrap items-center gap-2.5">
          {offline ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-700 dark:bg-slate-500/15 dark:text-slate-300">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              Offline · {formatAge(lastSyncedAt)}
            </span>
          ) : reconnecting ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-sky-700 dark:bg-sky-500/15 dark:text-emerald-300">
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
                CRR <strong className="text-[#007a5e] dark:text-emerald-400">{scoreboard.runRate.toFixed(2)}</strong>
              </span>
              <span className="hidden text-[11px] font-semibold tabular-nums text-slate-600 md:inline dark:text-slate-300">
                RRR <strong className="text-slate-600 dark:text-slate-400">{rrrValue !== null ? rrrValue.toFixed(2) : "—"}</strong>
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
                ? "bg-slate-100 text-slate-700 ring-1 ring-slate-300 dark:bg-slate-500/20 dark:text-slate-300 dark:ring-slate-500/50"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
            }`}
          >
            <Gauge className="h-3 w-3" aria-hidden="true" />
            {lowDataMode ? "2G ON" : "Low-Data"}
            {autoSlowNetwork && !lowDataMode ? " (Auto)" : ""}
          </button>
        </div>
      </div>

      {alertNotice ? (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-1 text-center text-[11px] font-semibold text-slate-600 dark:border-white/10 dark:bg-[#131a22] dark:text-slate-300">
          {alertNotice}
        </div>
      ) : null}

      {wicketToast ? (
        <div
          role="alert"
          className="anim-pop fixed right-4 top-[112px] z-50 max-w-xs rounded-xl border border-rose-400 bg-rose-600 px-4 py-3 text-xs text-white shadow-xl shadow-rose-950/30"
        >
          <p className="font-extrabold uppercase tracking-wider">WICKET!</p>
          <p className="mt-0.5 font-medium text-rose-50">{wicketToast}</p>
        </div>
      ) : null}
    </div>
  );
});
