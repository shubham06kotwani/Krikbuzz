import { create } from "zustand";
import type {
  BallDTO,
  ChatDTO,
  LeaderboardEntry,
  ScoreboardDTO
} from "@krikbuzz/shared";
import { loadMatchSnapshot, saveMatchSnapshot } from "@/lib/offlineCache";

interface MatchState {
  matchId: string;
  scoreboard: ScoreboardDTO | null;
  balls: BallDTO[];
  chat: ChatDTO[];
  leaderboard: LeaderboardEntry[];
  summary: { innings: number; highlights: string[] } | null;
  lastSeq: number;
  lastSyncedAt: number | null;
  status: "connecting" | "live" | "reconnecting" | "offline";
  hydrateFromCache: (matchId: string) => Promise<void>;
  applyBall: (ball: BallDTO, scoreboard: ScoreboardDTO) => void;
  applyCommentary: (seq: number, text: string) => void;
  addChat: (message: ChatDTO) => void;
  setLeaderboard: (entries: LeaderboardEntry[]) => void;
  setSummary: (innings: number, highlights: string[]) => void;
  setStatus: (status: MatchState["status"]) => void;
}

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
  lastSeq: 0,
  lastSyncedAt: null,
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
        lastSeq: 0,
        lastSyncedAt: null
      });
    }

    const cached = await loadMatchSnapshot(matchId);
    if (!cached) {
      set({ matchId });
      return;
    }
    if (cached.lastSeq > get().lastSeq) {
      set({
        matchId,
        scoreboard: cached.scoreboard,
        balls: cached.balls,
        lastSeq: cached.lastSeq,
        lastSyncedAt: cached.savedAt
      });
    }
  },

  applyBall: (ball, scoreboard) => {
    set((state) => {
      if (state.balls.some((item) => item.seq === ball.seq)) {
        return state;
      }
      const nextBalls = [ball, ...state.balls].slice(0, 120);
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

  setStatus: (status) =>
    set((state) => (state.status === status ? state : { status }))
}));
