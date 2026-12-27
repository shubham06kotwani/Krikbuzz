import type { FastifyInstance } from "fastify";
import { askSchema } from "@krikbuzz/shared";
import { prisma } from "../plugins/prisma.js";
import { redis } from "../plugins/redis.js";
import { answerMatchQuestion } from "../services/askMatch.js";

export async function askRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    "/api/matches/:id/ask",
    async (request, reply) => {
      const rateKey = `ratelimit:ask:${request.ip}`;
      const hits = await redis.incr(rateKey).catch(() => 1);
      if (hits === 1) {
        await redis.expire(rateKey, 60).catch(() => {});
      }
      if (hits > 15) {
        return reply.code(429).send({
          error: "Too many AI questions. Please wait a minute before asking again."
        });
      }

      const parsed = askSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: "Invalid question",
          details: parsed.error.flatten().fieldErrors
        });
      }

      const match = await prisma.match.findUnique({
        where: { id: request.params.id },
        select: { id: true }
      });
      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      const answer = await answerMatchQuestion(match.id, parsed.data.question.trim());
      return reply.code(200).send({ answer });
    }
  );
}
