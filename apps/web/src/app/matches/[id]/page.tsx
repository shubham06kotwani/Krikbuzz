"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  BarChart3,
  ClipboardList,
  LogIn,
  LogOut,
  MessageSquare,
  Sparkles,
  Target,
  User
} from "lucide-react";
import type { ChatDTO, LeaderboardEntry, ReactionType } from "@krikbuzz/shared";
import { useMatchStore } from "@/store/matchStore";
import { useMatchSocket } from "@/hooks/useMatchSocket";
import { useNetworkMode } from "@/hooks/useNetworkMode";
import { API_BASE } from "@/lib/api";
import { NetworkBanner } from "@/components/NetworkBanner";
import { Scoreboard } from "@/components/Scoreboard";
import { AdminBar } from "@/components/AdminBar";
import { BallFeed } from "@/components/BallFeed";
import { MatchAnalytics } from "@/components/MatchAnalytics";
import { Predictor } from "@/components/Predictor";
import { Leaderboard } from "@/components/Leaderboard";
import { FanChat } from "@/components/FanChat";
import { AskMatch } from "@/components/AskMatch";
import { ThemeToggle } from "@/components/ThemeToggle";

type TabKey = "feed" | "scorecard" | "analytics" | "predict" | "chat" | "ask";

const TABS: { key: TabKey; label: string; icon: typeof Activity }[] = [
  { key: "feed", label: "Commentary", icon: Activity },
  { key: "scorecard", label: "Scorecard", icon: ClipboardList },
  { key: "analytics", label: "Analytics", icon: BarChart3 },
  { key: "predict", label: "Predict", icon: Target },
  { key: "chat", label: "Chat", icon: MessageSquare },
  { key: "ask", label: "Ask AI", icon: Sparkles }
];

function MiniScorecard() {
  const balls = useMatchStore((state) => state.balls);
  const scoreboard = useMatchStore((state) => state.scoreboard);

  const stats = useMemo(() => {
    const innings = scoreboard?.innings ?? 1;
    const inningsBalls = balls.filter((b) => b.innings === innings);

    const batters = new Map<
      string,
      { name: string; runs: number; balls: number; fours: number; sixes: number; out: boolean }
    >();
    const bowlers = new Map<
      string,
      { name: string; runs: number; legalBalls: number; wickets: number }
    >();

    for (const ball of inningsBalls) {
      const bat = batters.get(ball.batter) ?? {
        name: ball.batter,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        out: false
      };
      bat.runs += ball.runs;
      if (ball.extraType !== "wide") {
        bat.balls += 1;
      }
      if (ball.runs === 4) {
        bat.fours += 1;
      }
      if (ball.runs === 6) {
        bat.sixes += 1;
      }
      if (ball.isWicket) {
        bat.out = true;
      }
      batters.set(ball.batter, bat);

      const bowl = bowlers.get(ball.bowler) ?? {
        name: ball.bowler,
        runs: 0,
        legalBalls: 0,
        wickets: 0
      };
      if (ball.extraType !== "bye" && ball.extraType !== "leg_bye") {
        bowl.runs += ball.runs + ball.extras;
      }
      if (ball.isLegal) {
        bowl.legalBalls += 1;
      }
      if (ball.isWicket && ball.wicketType !== "run out") {
        bowl.wickets += 1;
      }
      bowlers.set(ball.bowler, bowl);
    }

    return {
      batters: [...batters.values()].sort((a, b) => b.runs - a.runs),
      bowlers: [...bowlers.values()].sort(
        (a, b) => b.wickets - a.wickets || a.runs - b.runs
      )
    };
  }, [balls, scoreboard]);

  if (stats.batters.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 shadow-sm dark:border-white/10 dark:bg-[#131a22] dark:text-slate-400">
        Scorecard updates automatically once the first ball is bowled.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131a22]">
        <div className="border-b border-slate-100 bg-emerald-50/70 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#007a5e] dark:border-white/10 dark:bg-white/[0.02] dark:text-emerald-300">
          Batting
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-500 dark:border-white/5">
              <tr>
                <th className="px-4 py-2 font-bold">Batter</th>
                <th className="px-2 py-2 text-right font-bold">R</th>
                <th className="px-2 py-2 text-right font-bold">B</th>
                <th className="px-2 py-2 text-right font-bold">4s</th>
                <th className="px-2 py-2 text-right font-bold">6s</th>
                <th className="px-4 py-2 text-right font-bold">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {stats.batters.map((bat) => {
                const sr = bat.balls > 0 ? ((bat.runs / bat.balls) * 100).toFixed(1) : "0.0";
                return (
                  <tr
                    key={bat.name}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">
                      {bat.name}
                      {!bat.out ? (
                        <span className="ml-1 text-[#009270] dark:text-emerald-400">*</span>
                      ) : null}
                    </td>
                    <td className="px-2 py-2.5 text-right font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {bat.runs}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                      {bat.balls}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                      {bat.fours}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                      {bat.sixes}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                      {sr}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131a22]">
        <div className="border-b border-slate-100 bg-indigo-50/70 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:border-white/10 dark:bg-white/[0.02] dark:text-indigo-300">
          Bowling
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-500 dark:border-white/5">
              <tr>
                <th className="px-4 py-2 font-bold">Bowler</th>
                <th className="px-2 py-2 text-right font-bold">O</th>
                <th className="px-2 py-2 text-right font-bold">R</th>
                <th className="px-2 py-2 text-right font-bold">W</th>
                <th className="px-4 py-2 text-right font-bold">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {stats.bowlers.map((bowl) => {
                const overs = `${Math.floor(bowl.legalBalls / 6)}.${bowl.legalBalls % 6}`;
                const econ =
                  bowl.legalBalls > 0
                    ? (bowl.runs / (bowl.legalBalls / 6)).toFixed(2)
                    : "0.00";
                return (
                  <tr
                    key={bowl.name}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">
                      {bowl.name}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {overs}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {bowl.runs}
                    </td>
                    <td className="px-2 py-2.5 text-right font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
                      {bowl.wickets}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                      {econ}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function MatchPage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] : (rawId ?? "demo");
  const [activeTab, setActiveTab] = useState<TabKey>("feed");
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<"fan" | "admin" | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [matchMeta, setMatchMeta] = useState<{
    title: string;
    teamA?: string;
    teamB?: string;
  }>({ title: "Live Match Centre" });

  const hydrateFromCache = useMatchStore((state) => state.hydrateFromCache);
  const hydratedMatchId = useMatchStore((state) => state.hydratedMatchId);
  const setLeaderboard = useMatchStore((state) => state.setLeaderboard);
  const addChat = useMatchStore((state) => state.addChat);
  const setReactions = useMatchStore((state) => state.setReactions);
  const { isOnline, lowDataMode, autoSlowNetwork, toggleLowDataMode } =
    useNetworkMode();

  useEffect(() => {
    void hydrateFromCache(id);
    const savedToken = localStorage.getItem("krikbuzz:token");
    const savedUser = localStorage.getItem("krikbuzz:user");
    setToken(savedToken);
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser) as {
          role?: "fan" | "admin";
          name?: string;
        };
        setRole(parsed.role ?? "fan");
        setUserName(parsed.name ?? null);
      } catch {
        setRole(null);
        setUserName(null);
      }
    }
  }, [id, hydrateFromCache]);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_BASE}/api/matches`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            matches?: { id: string; title: string; teamA: string; teamB: string }[];
          } | null
        ) => {
          const match = data?.matches?.find((m) => m.id === id);
          if (match) {
            setMatchMeta({
              title: match.title,
              teamA: match.teamA,
              teamB: match.teamB
            });
          }
        }
      )
      .catch(() => {});

    fetch(`${API_BASE}/api/matches/${encodeURIComponent(id)}/leaderboard`, {
      signal: controller.signal
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { leaderboard?: LeaderboardEntry[] } | null) => {
        if (data?.leaderboard) {
          setLeaderboard(data.leaderboard);
        }
      })
      .catch(() => {});

    fetch(`${API_BASE}/api/matches/${encodeURIComponent(id)}/chat`, {
      signal: controller.signal
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { messages?: ChatDTO[] } | null) => {
        if (data?.messages) {
          for (const msg of data.messages) {
            addChat(msg);
          }
        }
      })
      .catch(() => {});

    fetch(`${API_BASE}/api/matches/${encodeURIComponent(id)}/reactions`, {
      signal: controller.signal
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { counts?: Record<ReactionType, number> } | null) => {
        if (data?.counts) {
          setReactions(data.counts);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [id, setLeaderboard, addChat, setReactions]);

  useMatchSocket(id, hydratedMatchId === id);

  function handleLogout() {
    localStorage.removeItem("krikbuzz:token");
    localStorage.removeItem("krikbuzz:user");
    setToken(null);
    setRole(null);
    setUserName(null);
  }

  return (
    <div className="min-h-screen bg-[#f2f5f7] text-slate-900 dark:bg-[#0b1015] dark:text-slate-100">
      {/* Sticky midnight cobalt top navigation */}
      <header className="sticky top-0 z-30 h-[56px] bg-[#009270] shadow-md shadow-emerald-950/20">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-sm font-black text-[#009270] shadow-sm">
              K
            </span>
            <span className="text-lg font-extrabold tracking-tight text-white">
              krikbuzz<span className="font-normal text-emerald-100">.live</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {token ? (
              <>
                <span
                  title={
                    role === "admin"
                      ? "Official Scorer / Admin"
                      : "Spectator / Fan"
                  }
                  className="hidden items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white sm:inline-flex"
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{userName ?? (role === "admin" ? "Match Umpire" : "Fan")}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                      role === "admin"
                        ? "bg-slate-400 text-slate-950"
                        : "bg-emerald-400/30 text-emerald-100"
                    }`}
                  >
                    {role === "admin" ? "UMPIRE" : "FAN"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-black/35"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Log Out
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#009270] shadow-sm transition hover:bg-emerald-50"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Log In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Sticky score ticker with LIVE, score, overs, CRR, RRR, 6-ball timeline, wicket alerts & 2G toggle */}
      <NetworkBanner
        isOnline={isOnline}
        lowDataMode={lowDataMode}
        autoSlowNetwork={autoSlowNetwork}
        onToggleLowData={toggleLowDataMode}
      />

      <main className="mx-auto max-w-6xl px-4 py-5">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-4">
            <Scoreboard
              matchId={id}
              title={matchMeta.title}
              teamA={matchMeta.teamA}
              teamB={matchMeta.teamB}
            />

            <AdminBar matchId={id} token={token} role={role} />

            {/* Clean underline tab bar */}
            <nav
              aria-label="Match sections"
              className="cricket-scroll flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-white/10"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    aria-current={isSelected ? "page" : undefined}
                    className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition ${
                      isSelected
                        ? "border-[#009270] text-[#007a5e] dark:border-emerald-400 dark:text-emerald-400"
                        : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <div>
              {activeTab === "feed" ? <BallFeed /> : null}
              {activeTab === "scorecard" ? <MiniScorecard /> : null}
              {activeTab === "analytics" ? <MatchAnalytics /> : null}
              {activeTab === "predict" ? (
                <div className="space-y-4">
                  <Predictor matchId={id} token={token} />
                  <Leaderboard />
                </div>
              ) : null}
              {activeTab === "chat" ? (
                lowDataMode ? (
                  <p className="rounded-2xl border border-slate-300 bg-slate-50 p-4 text-xs font-medium text-slate-700 dark:border-slate-500/30 dark:bg-slate-500/10 dark:text-slate-200">
                    Fan chat is paused in 2G Low-Data Mode to keep live score updates fast.
                  </p>
                ) : (
                  <FanChat matchId={id} token={token} />
                )
              ) : null}
              {activeTab === "ask" ? <AskMatch matchId={id} /> : null}
            </div>
          </div>

          <aside className="hidden space-y-4 lg:block">
            <div className="sticky top-[116px] space-y-4">
              {activeTab !== "predict" ? (
                <>
                  <Predictor matchId={id} token={token} />
                  <Leaderboard />
                </>
              ) : (
                <AskMatch matchId={id} />
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
