"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { ScoreboardDTO } from "@krikbuzz/shared";
import {
  BarChart3,
  ChevronRight,
  LogIn,
  MessageSquare,
  Radio,
  Sparkles,
  Target,
  Trophy,
  WifiOff
} from "lucide-react";
import { API_BASE } from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";

interface MatchSummary {
  id: string;
  title: string;
  teamA: string;
  teamB: string;
  status: string;
  innings: number;
  scoreboard?: ScoreboardDTO;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

const FEATURES = [
  {
    icon: Sparkles,
    title: "Live AI Commentary",
    desc: "Grounded ball-by-ball English lines powered by Gemini & Groq"
  },
  {
    icon: BarChart3,
    title: "Visual Match Analytics",
    desc: "Runs per over, score progression, phase run rates & ball breakdown"
  },
  {
    icon: Target,
    title: "Over Predictor & Leaderboard",
    desc: "Predict the next over (0-5, 6-10, 11+) and climb live rankings"
  },
  {
    icon: MessageSquare,
    title: "Moderated Fan Chat",
    desc: "Real-time fan banter with 5/10s rate limit and AI abuse moderation"
  },
  {
    icon: Trophy,
    title: "Win Probability Bar",
    desc: "Real-time momentum tug-of-war updating after every delivery"
  },
  {
    icon: WifiOff,
    title: "Offline & 2G Ready PWA",
    desc: "Reconnect seq replay, IndexedDB scorecard cache & low-data toggle"
  }
];

export default function HomePage() {
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadMatches = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/matches`, { cache: "no-store" });
        if (!res.ok) {
          throw new Error("Could not load matches.");
        }
        const data = (await res.json()) as { matches?: MatchSummary[] };
        if (active) {
          setMatches(data.matches ?? []);
          setError(null);
        }
      } catch {
        if (active) {
          setError("Live API is unreachable right now. You can still open the demo match.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadMatches();
    const timer = setInterval(() => void loadMatches(), 4000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#f2f5f7] text-slate-900 dark:bg-[#0b1015] dark:text-slate-100">
      <header className="sticky top-0 z-30 bg-[#009270] shadow-md shadow-emerald-950/20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-sm font-black text-[#009270] shadow-sm">
              K
            </span>
            <span className="text-lg font-extrabold tracking-tight text-white">
              krikbuzz<span className="font-normal text-emerald-100">.live</span>
            </span>
          </Link>

          <nav className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/matches/demo"
              className="hidden rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 sm:inline-flex"
            >
              Live Scores
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#009270] shadow-sm transition hover:bg-emerald-50"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Log In
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-[#009270] via-[#007a5e] to-[#0f3d33] p-6 text-white shadow-xl shadow-emerald-950/15 sm:p-9 dark:border-white/10 dark:from-[#009270]/35 dark:via-[#131a22] dark:to-[#0b1015]">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-sm">
              <Radio className="h-3 w-3" aria-hidden="true" />
              Always-Live Match Centre
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Every Ball. Every Stat.{" "}
              <span className="text-slate-200 dark:text-emerald-300">Sub-Second Live.</span>
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-emerald-50/90 dark:text-slate-300">
              Follow cricket the way fans love — sticky score ticker, live
              English commentary, win probability bar, runs-per-over &amp;
              score progression analytics, over predictions, and reconnect
              replay that never misses a ball.
            </p>
            <div className="mt-6">
              <Link
                href="/matches/demo"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-sm font-extrabold text-[#007a5e] shadow-lg shadow-black/15 transition hover:bg-emerald-50 dark:bg-[#009270] dark:text-white dark:hover:bg-[#00a881]"
              >
                Watch Live &amp; Predict
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Live Matches Grid */}
        <section className="mt-8" aria-label="Live matches">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Live Matches ({matches.length || 1})
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007a5e] dark:text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Auto-refreshing live
            </span>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {loading ? (
              <>
                <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#131a22]" />
                <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#131a22]" />
                <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#131a22]" />
              </>
            ) : matches.length > 0 ? (
              matches.map((match) => {
                const sb = match.scoreboard;
                return (
                  <Link
                    key={match.id}
                    href={`/matches/${match.id}`}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#009270] hover:shadow-lg dark:border-white/10 dark:bg-[#131a22] dark:hover:border-[#009270]/70"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5 dark:border-white/10 dark:bg-white/[0.02]">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                        <span className="h-2 w-2 rounded-full bg-rose-500" />
                        {match.status} · T20
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-[#007a5e] dark:bg-white/10 dark:text-slate-300">
                        Innings {sb?.innings ?? match.innings}
                      </span>
                    </div>

                    <div className="p-4">
                      <p className="truncate text-sm font-extrabold text-slate-900 group-hover:text-[#009270] dark:text-white dark:group-hover:text-emerald-300">
                        {match.title}
                      </p>

                      <div className="mt-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#009270]/15 text-[11px] font-black text-[#007a5e] dark:bg-[#009270]/25 dark:text-emerald-300">
                              {getInitials(match.teamA)}
                            </span>
                            <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-200">
                              {match.teamA}
                            </span>
                          </div>
                          {sb ? (
                            <span className="shrink-0 text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                              {sb.runs}-{sb.wickets}{" "}
                              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                ({sb.overs})
                              </span>
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-[11px] font-black text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                              {getInitials(match.teamB)}
                            </span>
                            <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                              {match.teamB}
                            </span>
                          </div>
                          {sb?.target ? (
                            <span className="shrink-0 text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                              Target {sb.target}
                            </span>
                          ) : sb ? (
                            <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[#007a5e] dark:text-emerald-400">
                              CRR {sb.runRate.toFixed(2)}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold text-[#009270] dark:border-white/10 dark:text-emerald-400">
                        <span>Open Match Centre</span>
                        <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                      </div>
                    </div>
                  </Link>
                );
              })
            ) : (
              <div className="space-y-3 md:col-span-2 lg:col-span-3">
                {error ? (
                  <p className="rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-xs font-medium text-slate-700 dark:border-slate-500/30 dark:bg-slate-500/10 dark:text-slate-200">
                    {error}
                  </p>
                ) : null}
                <Link
                  href="/matches/demo"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#009270] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#00a881]"
                >
                  Open Demo Match Centre
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Feature highlights */}
        <section className="mt-10 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#131a22]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#009270] dark:bg-[#009270]/20 dark:text-emerald-400">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                  {feat.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
