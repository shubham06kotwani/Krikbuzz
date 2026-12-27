"use client";
import { useEffect, useRef } from "react";
import type { WSEvent } from "@krikbuzz/shared";
import { useMatchStore } from "@/store/matchStore";
import { WS_BASE } from "@/lib/api";

export function useMatchSocket(matchId: string, enabled = true) {
  const attemptRef = useRef(0);
  const applyBall = useMatchStore((state) => state.applyBall);
  const applyCommentary = useMatchStore((state) => state.applyCommentary);
  const addChat = useMatchStore((state) => state.addChat);
  const setLeaderboard = useMatchStore((state) => state.setLeaderboard);
  const setSummary = useMatchStore((state) => state.setSummary);
  const setReactions = useMatchStore((state) => state.setReactions);
  const spawnFloatingReaction = useMatchStore((state) => state.spawnFloatingReaction);
  const resetMatch = useMatchStore((state) => state.resetMatch);
  const setStatus = useMatchStore((state) => state.setStatus);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let manuallyClosed = false;

    const connect = () => {
      const since = useMatchStore.getState().lastSeq;
      setStatus(since > 0 ? "reconnecting" : "connecting");

      ws = new WebSocket(`${WS_BASE}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`);

      ws.onopen = () => {
        attemptRef.current = 0;
        setStatus("live");
      };

      ws.onmessage = (event) => {
        if (typeof event.data !== "string") {
          return;
        }
        let message: WSEvent;
        try {
          message = JSON.parse(event.data) as WSEvent;
        } catch {
          return;
        }
        if (message.type === "ball") {
          applyBall(message.ball, message.scoreboard);
        } else if (message.type === "commentary") {
          applyCommentary(message.seq, message.text);
        } else if (message.type === "chat") {
          addChat(message.message);
        } else if (message.type === "leaderboard") {
          setLeaderboard(message.entries);
        } else if (message.type === "summary") {
          setSummary(message.innings, message.highlights);
        } else if (message.type === "reaction") {
          setReactions(message.counts);
          spawnFloatingReaction(message.reaction);
        } else if (message.type === "reset") {
          resetMatch(matchId);
        }
      };

      ws.onclose = () => {
        if (manuallyClosed) {
          return;
        }
        setStatus("offline");
        const backoff = Math.min(10000, 500 * 2 ** attemptRef.current);
        const jitter = Math.random() * 400;
        attemptRef.current += 1;
        reconnectTimer = setTimeout(connect, backoff + jitter);
      };
    };

    connect();

    return () => {
      manuallyClosed = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      ws?.close();
    };
  }, [
    enabled,
    matchId,
    applyBall,
    applyCommentary,
    addChat,
    setLeaderboard,
    setSummary,
    setReactions,
    spawnFloatingReaction,
    resetMatch,
    setStatus
  ]);
}