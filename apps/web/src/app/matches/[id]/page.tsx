"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { ChatDTO, LeaderboardEntry } from "@krikbuzz/shared";
import { useMatchStore } from "@/store/matchStore";
import { useMatchSocket } from "@/hooks/useMatchSocket";
import { useNetworkMode } from "@/hooks/useNetworkMode";
import { API_BASE } from "@/lib/api";
import { NetworkBanner } from "@/components/NetworkBanner";
import { Scoreboard } from "@/components/Scoreboard";
import { AdminBar } from "@/components/AdminBar";
import { BallFeed } from "@/components/BallFeed";
import { Predictor } from "@/components/Predictor";
import { Leaderboard } from "@/components/Leaderboard";
import { FanChat } from "@/components/FanChat";
import { AskMatch } from "@/components/AskMatch";

type TabKey = "feed" | "predict" | "chat" | "ask";

const TABS: { key: TabKey; label: string }[] = [
  { key: "feed", label: "Live" },
  { key: "predict", label: "Predict" },
  { key: "chat", label: "Chat" },
  { key: "ask", label: "Ask AI" }
];

export default function MatchPage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] : (rawId ?? "demo");
  const [activeTab, setActiveTab] = useState<TabKey>("feed");
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<"fan" | "admin" | null>(null);
  const [title, setTitle] = useState("Live Match Centre");

  const hydrateFromCache = useMatchStore((state) => state.hydrateFromCache);
  const setLeaderboard = useMatchStore((state) => state.setLeaderboard);
  const addChat = useMatchStore((state) => state.addChat);
  const { isOnline, lowDataMode, autoSlowNetwork, toggleLowDataMode } =
    useNetworkMode();

  useEffect(() => {
    void hydrateFromCache(id);
    const savedToken = localStorage.getItem("krikbuzz:token");
    const savedUser = localStorage.getItem("krikbuzz:user");
    setToken(savedToken);
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser) as { role?: "fan" | "admin" };
        setRole(parsed.role ?? "fan");
      } catch {
        setRole(null);
      }
    }
  }, [id, hydrateFromCache]);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_BASE}/api/matches`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { matches?: { id: string; title: string }[] } | null) => {
        const match = data?.matches?.find((m) => m.id === id);
        if (match) {
          setTitle(match.title);
        }
      })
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

    return () => controller.abort();
  }, [id, setLeaderboard, addChat]);

  useMatchSocket(id);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col bg-zinc-950 text-zinc-100">
      <NetworkBanner
        isOnline={isOnline}
        lowDataMode={lowDataMode}
        autoSlowNetwork={autoSlowNetwork}
        onToggleLowData={toggleLowDataMode}
      />

      <Scoreboard title={title} />

      <AdminBar matchId={id} token={token} role={role} />

      <nav
        aria-label="Match sections"
        className="grid grid-cols-4 gap-1 border-b border-zinc-800 bg-zinc-950 px-3 pt-2"
      >
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-current={isSelected ? "page" : undefined}
              className={`border-b-2 pb-2 text-xs font-semibold transition ${
                isSelected
                  ? "border-emerald-400 text-emerald-400"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="flex-1 space-y-3 p-3">
        {activeTab === "feed" ? <BallFeed /> : null}

        {activeTab === "predict" ? (
          <>
            <Predictor matchId={id} token={token} />
            <Leaderboard />
          </>
        ) : null}

        {activeTab === "chat" ? (
          lowDataMode ? (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
              Fan chat is paused in 2G Low-Data Mode to keep live score updates fast.
            </p>
          ) : (
            <FanChat matchId={id} token={token} />
          )
        ) : null}

        {activeTab === "ask" ? <AskMatch matchId={id} /> : null}
      </div>
    </main>
  );
}