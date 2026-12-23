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

  applyBall: (ball, scoreboard) =>
    set((state) => {
      if (state.balls.some((item) => item.seq === ball.seq)) {
        return state;
      }
      const nextBalls = [ball, ...state.balls].slice(0, 120);
      const nextSeq = Math.max(state.lastSeq, ball.seq);
      const now = Date.now();

      void saveMatchSnapshot({
        matchId: state.matchId,
        scoreboard,
        balls: nextBalls,
        lastSeq: nextSeq,
        savedAt: now
      });

      return {
        scoreboard,
        balls: nextBalls,
        lastSeq: nextSeq,
        lastSyncedAt: now
      };
    }),

  applyCommentary: (seq, text) =>
    set((state) => ({
      balls: state.balls.map((item) =>
        item.seq === seq ? { ...item, commentary: text } : item
      )
    })),

  addChat: (message) =>
    set((state) => {
      if (state.chat.some((item) => item.id === message.id)) {
        return state;
      }
      return { chat: [...state.chat, message].slice(-100) };
    }),

  setLeaderboard: (entries) => set({ leaderboard: entries }),

  setSummary: (innings, highlights) => set({ summary: { innings, highlights } }),

  setStatus: (status) => set({ status })
}));