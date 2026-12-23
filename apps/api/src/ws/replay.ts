import WebSocket from "ws";
import type { BallDTO } from "@krikbuzz/shared";
import { prisma } from "../plugins/prisma.js";
import { computeScoreboard } from "../services/matchEngine.js";
import { matchHub, type ClientSocket } from "./hub.js";

export function toBallDTO(ball: {
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  batter: string;
  bowler: string;
  runs: number;
  extras: number;
  extraType: string | null;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string | null;
  commentary: string | null;
  createdAt: Date;
}): BallDTO {
  return {
    seq: ball.seq,
    innings: ball.innings,
    over: ball.over,
    ballInOver: ball.ballInOver,
    batter: ball.batter,
    bowler: ball.bowler,
    runs: ball.runs,
    extras: ball.extras,
    extraType: ball.extraType as BallDTO["extraType"],
    isLegal: ball.isLegal,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
    commentary: ball.commentary,
    createdAt: ball.createdAt.toISOString()
  };
}

export async function attachWithReplay(client: ClientSocket, sinceSeq: number) {
  client.replaying = true;
  matchHub.register(client);

  try {
    const missedBalls = await prisma.ball.findMany({
      where: {
        matchId: client.matchId,
        seq: { gt: sinceSeq }
      },
      orderBy: { seq: "asc" }
    });

    const scoreboard = await computeScoreboard(client.matchId);
    let highestSentSeq = sinceSeq;

    for (const ball of missedBalls) {
      if (client.ws.readyState !== WebSocket.OPEN) {
        return;
      }
      client.ws.send(
        JSON.stringify({
          type: "ball",
          seq: ball.seq,
          ball: toBallDTO(ball),
          scoreboard
        })
      );
      highestSentSeq = ball.seq;
    }

    while (client.pending.length > 0) {
      const raw = client.pending.shift()!;
      let parsed: { type?: string; seq?: number };
      try {
        parsed = JSON.parse(raw) as { type?: string; seq?: number };
      } catch {
        continue;
      }
      if (parsed.type === "ball" && typeof parsed.seq === "number" && parsed.seq <= highestSentSeq) {
        continue;
      }
      if (client.ws.readyState !== WebSocket.OPEN) {
        return;
      }
      client.ws.send(raw);
      if (parsed.type === "ball" && typeof parsed.seq === "number" && parsed.seq > highestSentSeq) {
        highestSentSeq = parsed.seq;
      }
    }
  } finally {
    client.replaying = false;
  }
}