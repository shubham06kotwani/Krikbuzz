import type { FastifyInstance } from "fastify";
import { chatSchema, type ChatDTO } from "@krikbuzz/shared";
import { prisma } from "../plugins/prisma.js";
import { requireAuth } from "../plugins/auth.js";
import { checkChatRateLimit, moderateChatText } from "../services/moderation.js";
import { matchHub } from "../ws/hub.js";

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
}
