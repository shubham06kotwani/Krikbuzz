import type { FastifyInstance } from "fastify";
import { chatSchema, reactionSchema, type ChatDTO, type ReactionType } from "@krikbuzz/shared";
import { prisma } from "../plugins/prisma.js";
import { redis } from "../plugins/redis.js";
import { requireAuth } from "../plugins/auth.js";
import { checkChatRateLimit, moderateChatText } from "../services/moderation.js";
import { matchHub } from "../ws/hub.js";

const REACTION_KEYS: ReactionType[] = ["fire", "clap", "shock", "six"];

async function getReactionCounts(matchId: string): Promise<Record<ReactionType, number>> {
  const raw = await redis.hgetall(`reactions:${matchId}`).catch(() => ({} as Record<string, string>));
  return {
    fire: Number(raw.fire ?? 0),
    clap: Number(raw.clap ?? 0),
    shock: Number(raw.shock ?? 0),
    six: Number(raw.six ?? 0)
  };
}

export async function chatRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    "/api/matches/:id/chat",
    { preHandler: requireAuth },
    async (request, reply) => {
      const parsed = chatSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: "Invalid chat message",
          details: parsed.error.flatten().fieldErrors
        });
      }

      const text = parsed.data.text.trim();
      if (!text) {
        return reply.code(400).send({ error: "Message cannot be empty" });
      }

      const user = request.user!;
      const allowedByRate = await checkChatRateLimit(user.userId);
      if (!allowedByRate) {
        return reply.code(429).send({
          error: "Rate limit exceeded. Max 5 messages every 10 seconds."
        });
      }

      const moderation = await moderateChatText(text);
      if (!moderation.allowed) {
        return reply.code(422).send({
          error: "Message blocked by moderation",
          reason: moderation.reason
        });
      }

      const match = await prisma.match.findUnique({
        where: { id: request.params.id },
        select: { id: true }
      });
      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      const created = await prisma.chatMessage.create({
        data: {
          matchId: match.id,
          userId: user.userId,
          text
        }
      });

      const message: ChatDTO = {
        id: created.id,
        userName: user.name,
        text: created.text,
        createdAt: created.createdAt.toISOString()
      };

      await matchHub.publish(match.id, { type: "chat", message });

      return reply.code(201).send({ message });
    }
  );

  app.get<{ Params: { id: string } }>(
    "/api/matches/:id/reactions",
    async (request, reply) => {
      const match = await prisma.match.findUnique({
        where: { id: request.params.id },
        select: { id: true }
      });
      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }
      const counts = await getReactionCounts(match.id);
      return { counts };
    }
  );

  app.post<{ Params: { id: string } }>(
    "/api/matches/:id/reactions",
    async (request, reply) => {
      const parsed = reactionSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: "Invalid reaction type" });
      }

      const match = await prisma.match.findUnique({
        where: { id: request.params.id },
        select: { id: true }
      });
      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      const rateKey = `ratelimit:react:${request.ip}`;
      const hits = await redis.incr(rateKey).catch(() => 1);
      if (hits === 1) {
        await redis.expire(rateKey, 10).catch(() => {});
      }
      if (hits > 15) {
        return reply.code(429).send({ error: "Too many reactions, slow down." });
      }

      const reaction = parsed.data.type;
      if (REACTION_KEYS.includes(reaction)) {
        await redis.hincrby(`reactions:${match.id}`, reaction, 1).catch(() => {});
      }
      const counts = await getReactionCounts(match.id);

      await matchHub.publish(match.id, { type: "reaction", reaction, counts });
      return reply.code(200).send({ counts });
    }
  );
}
