import type { FastifyInstance } from "fastify";
import { prisma } from "../plugins/prisma.js";
import { computeScoreboard, getLeaderboard } from "../services/matchEngine.js";
import { toBallDTO } from "../ws/replay.js";

export async function matchRoutes(app: FastifyInstance) {
  app.get("/api/matches", async () => {
    const matches = await prisma.match.findMany({
      orderBy: { id: "asc" },
      select: {
        id: true,
        title: true,
        teamA: true,
        teamB: true,
        status: true,
        innings: true,
        lastSeq: true
      }
    });

    const enriched = await Promise.all(
      matches.map(async (match) => ({
        ...match,
        scoreboard: await computeScoreboard(match.id)
      }))
    );

    return { matches: enriched };
  });

  app.get<{ Params: { id: string } }>("/api/matches/:id", async (request, reply) => {
    const match = await prisma.match.findUnique({
      where: { id: request.params.id }
    });
    if (!match) {
      return reply.code(404).send({ error: "Match not found" });
    }
    const scoreboard = await computeScoreboard(match.id);
    return { match, scoreboard };
  });

  app.get<{ Params: { id: string }; Querystring: { since?: string } }>(
    "/api/matches/:id/balls",
    async (request, reply) => {
      const match = await prisma.match.findUnique({
        where: { id: request.params.id },
        select: { id: true }
      });
      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      const rawSince = Number(request.query.since ?? "0");
      const since = Number.isFinite(rawSince) && rawSince > 0 ? Math.floor(rawSince) : 0;

      const balls = await prisma.ball.findMany({
        where: { matchId: match.id, seq: { gt: since } },
        orderBy: { seq: "asc" }
      });

      return { balls: balls.map(toBallDTO) };
    }
  );

  app.get<{ Params: { id: string } }>(
    "/api/matches/:id/leaderboard",
    async (request, reply) => {
      const match = await prisma.match.findUnique({
        where: { id: request.params.id },
        select: { id: true }
      });
      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      const leaderboard = await getLeaderboard(match.id);
      return { leaderboard };
    }
  );

  app.get<{ Params: { id: string } }>(
    "/api/matches/:id/chat",
    async (request, reply) => {
      const match = await prisma.match.findUnique({
        where: { id: request.params.id },
        select: { id: true }
      });
      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      const rows = await prisma.chatMessage.findMany({
        where: { matchId: match.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { user: { select: { name: true } } }
      });

      const messages = rows.reverse().map((row) => ({
        id: row.id,
        userName: row.user.name,
        text: row.text,
        createdAt: row.createdAt.toISOString()
      }));

      return { messages };
    }
  );
}
