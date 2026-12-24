"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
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
    title: "Cricbuzz-Style AI Commentary",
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
    const controller = new AbortController();

    fetch(`${API_BASE}/api/matches`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Could not load matches.");
        }
        return (await res.json()) as { matches?: MatchSummary[] };
      })
      .then((data) => {
        setMatches(data.matches ?? []);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError("Live API is unreachable right now. You can still open the demo match.");
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f6fb] text-slate-900 dark:bg-[#070b14] dark:text-slate-100">
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#0f172a] via-[#172554] to-[#1e3a8a] shadow-md shadow-blue-950/20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-amber-400 text-sm font-black text-slate-950 shadow-md shadow-orange-500/30">
              K
            </span>
            <span className="text-lg font-extrabold tracking-tight text-white">
              krikbuzz<span className="font-semibold text-orange-400">.live</span>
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
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#1d4ed8] shadow-sm transition hover:bg-blue-50"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Log In
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-blue-200/80 bg-gradient-to-br from-[#1d4ed8] via-[#1e40af] to-[#172554] p-6 text-white shadow-xl shadow-blue-950/15 sm:p-9 dark:border-white/10 dark:from-[#1d4ed8]/35 dark:via-[#101726] dark:to-[#070b14]">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-sm">
              <Radio className="h-3 w-3" aria-hidden="true" />
              Always-Live Match Centre
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Every Ball. Every Stat.{" "}
              <span className="text-amber-300 dark:text-sky-300">Sub-Second Live.</span>
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-blue-50/90 dark:text-slate-300">
              Follow cricket the way fans love — sticky score ticker, live
              English commentary, win probability bar, runs-per-over &amp;
              score progression analytics, over predictions, and reconnect
              replay that never misses a ball.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/matches/demo"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-orange-500/25 transition hover:from-orange-400 hover:to-amber-400"
              >
                Watch Live Match
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
              >
                <Trophy className="h-4 w-4 text-amber-300" aria-hidden="true" />
                Join Predictions
              </Link>
            </div>
          </div>
        </section>

        {/* Matches grid */}
        <section className="mt-8" aria-label="Live matches">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Featured Matches
            </h2>
            <span className="text-xs font-medium text-slate-500">Auto-updating feed</span>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {loading ? (
              <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#101726]" />
            ) : matches.length > 0 ? (
              matches.map((match) => (
                <Link
                  key={match.id}
                  href={`/matches/${match.id}`}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#1d4ed8] hover:shadow-lg dark:border-white/10 dark:bg-[#101726] dark:hover:border-[#1d4ed8]/70"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5 dark:border-white/10 dark:bg-white/[0.02]">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
                      {match.status} · T20
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-[#1e40af] dark:bg-white/10 dark:text-slate-300">
                      Innings {match.innings}
                    </span>
                  </div>

                  <div className="p-4">
                    <p className="text-sm font-extrabold text-slate-900 group-hover:text-[#1d4ed8] dark:text-white dark:group-hover:text-sky-300">
                      {match.title}
                    </p>
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1d4ed8]/15 text-[11px] font-black text-[#1e40af] dark:bg-[#1d4ed8]/25 dark:text-sky-300">
                          {getInitials(match.teamA)}
                        </span>
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {match.teamA}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-[11px] font-black text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                          {getInitials(match.teamB)}
                        </span>
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {match.teamB}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold text-[#1d4ed8] dark:border-white/10 dark:text-sky-400">
                      <span>Open Live Match Centre</span>
                      <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <div className="space-y-3 md:col-span-2">
                {error ? (
                  <p className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                    {error}
                  </p>
                ) : null}
                <Link
                  href="/matches/demo"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d4ed8] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#2563eb]"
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
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#101726]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1d4ed8] dark:bg-[#1d4ed8]/20 dark:text-sky-400">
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
