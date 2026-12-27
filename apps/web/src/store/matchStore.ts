import { create } from "zustand";
import type {
  BallDTO,
  ChatDTO,
  LeaderboardEntry,
  ReactionType,
  ScoreboardDTO
} from "@krikbuzz/shared";
import {
  clearMatchSnapshot,
  loadMatchSnapshot,
  saveMatchSnapshot
} from "@/lib/offlineCache";

export interface FloatingReaction {
  id: number;
  type: ReactionType;
  offsetX: number;
}

interface MatchState {
  matchId: string;
  scoreboard: ScoreboardDTO | null;
  balls: BallDTO[];
  chat: ChatDTO[];
  leaderboard: LeaderboardEntry[];
  summary: { innings: number; highlights: string[] } | null;
  reactions: Record<ReactionType, number>;
  floatingReactions: FloatingReaction[];
  lastSeq: number;
  lastSyncedAt: number | null;
  hydratedMatchId: string | null;
  status: "connecting" | "live" | "reconnecting" | "offline";
  hydrateFromCache: (matchId: string) => Promise<void>;
  resetMatch: (matchId: string) => void;
  applyBall: (ball: BallDTO, scoreboard: ScoreboardDTO) => void;
  applyCommentary: (seq: number, text: string) => void;
  addChat: (message: ChatDTO) => void;
  setLeaderboard: (entries: LeaderboardEntry[]) => void;
  setSummary: (innings: number, highlights: string[]) => void;
  setReactions: (counts: Record<ReactionType, number>) => void;
  spawnFloatingReaction: (type: ReactionType) => void;
  setStatus: (status: MatchState["status"]) => void;
}

let nextFloatingId = 1;

let cacheWriteTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleSnapshotSave(getState: () => MatchState) {
  if (cacheWriteTimer) {
    return;
  }
  cacheWriteTimer = setTimeout(() => {
    cacheWriteTimer = null;
    const state = getState();
    if (!state.scoreboard) {
      return;
    }
    void saveMatchSnapshot({
      matchId: state.matchId,
      scoreboard: state.scoreboard,
      balls: state.balls,
      lastSeq: state.lastSeq,
      savedAt: state.lastSyncedAt ?? Date.now()
    });
  }, 2000);
}

export const useMatchStore = create<MatchState>((set, get) => ({
  matchId: "demo",
  scoreboard: null,
  balls: [],
  chat: [],
  leaderboard: [],
  summary: null,
  reactions: { fire: 0, clap: 0, shock: 0, six: 0 },
  floatingReactions: [],
  lastSeq: 0,
  lastSyncedAt: null,
  hydratedMatchId: null,
  status: "connecting",

  hydrateFromCache: async (matchId) => {
    const isMatchChange = get().matchId !== matchId;
    if (isMatchChange) {
      set({
        matchId,
        scoreboard: null,
        balls: [],
        chat: [],
        leaderboard: [],
        summary: null,
        reactions: { fire: 0, clap: 0, shock: 0, six: 0 },
        lastSeq: 0,
        lastSyncedAt: null,
        hydratedMatchId: null
      });
    }

    try {
      const cached = await loadMatchSnapshot(matchId);
      if (cached && cached.lastSeq > get().lastSeq) {
        set({
          matchId,
          scoreboard: cached.scoreboard,
          balls: cached.balls,
          lastSeq: cached.lastSeq,
          lastSyncedAt: cached.savedAt
        });
      } else {
        set({ matchId });
      }
    } finally {
      set({ hydratedMatchId: matchId });
    }
  },

  resetMatch: (matchId) => {
    if (cacheWriteTimer) {
      clearTimeout(cacheWriteTimer);
      cacheWriteTimer = null;
    }
    void clearMatchSnapshot(matchId);
    set({
      matchId,
      scoreboard: null,
      balls: [],
      leaderboard: [],
      summary: null,
      reactions: { fire: 0, clap: 0, shock: 0, six: 0 },
      lastSeq: 0,
      lastSyncedAt: null
    });
  },

  applyBall: (ball, scoreboard) => {
    set((state) => {
      if (state.balls.some((item) => item.seq === ball.seq)) {
        return state;
      }
      const nextBalls = [ball, ...state.balls].slice(0, 300);
      const nextSeq = Math.max(state.lastSeq, ball.seq);
      return {
        scoreboard,
        balls: nextBalls,
        lastSeq: nextSeq,
        lastSyncedAt: Date.now()
      };
    });
    scheduleSnapshotSave(get);
  },

  applyCommentary: (seq, text) =>
    set((state) => {
      const idx = state.balls.findIndex((item) => item.seq === seq);
      if (idx === -1 || state.balls[idx].commentary === text) {
        return state;
      }
      const nextBalls = state.balls.slice();
      nextBalls[idx] = { ...nextBalls[idx], commentary: text };
      return { balls: nextBalls };
    }),

  addChat: (message) =>
    set((state) => {
      if (state.chat.some((item) => item.id === message.id)) {
        return state;
      }
      return { chat: [...state.chat, message].slice(-100) };
    }),

  setLeaderboard: (entries) => set({ leaderboard: entries }),

  setSummary: (innings, highlights) => set({ summary: { innings, highlights } }),

  setReactions: (counts) => set({ reactions: counts }),

  spawnFloatingReaction: (type) => {
    const id = nextFloatingId++;
    const offsetX = Math.floor(Math.random() * 64) + 12;
    set((state) => ({
      floatingReactions: [...state.floatingReactions.slice(-11), { id, type, offsetX }]
    }));
    setTimeout(() => {
      set((state) => ({
        floatingReactions: state.floatingReactions.filter((item) => item.id !== id)
      }));
    }, 1550);
  },

  setStatus: (status) =>
    set((state) => (state.status === status ? state : { status }))
}));
