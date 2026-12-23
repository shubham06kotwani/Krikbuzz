import type { FastifyInstance } from "fastify";
import { askSchema } from "@krikbuzz/shared";
import { prisma } from "../plugins/prisma.js";
import { answerMatchQuestion } from "../services/askMatch.js";

export async function askRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    "/api/matches/:id/ask",
    async (request, reply) => {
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
