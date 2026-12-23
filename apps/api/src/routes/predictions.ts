import type { FastifyInstance } from "fastify";
import { predictionSchema } from "@krikbuzz/shared";
import { prisma } from "../plugins/prisma.js";
import { requireAuth } from "../plugins/auth.js";

export async function predictionRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    "/api/matches/:id/predictions",
    { preHandler: requireAuth },
    async (request, reply) => {
      const parsed = predictionSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: "Invalid prediction payload",
          details: parsed.error.flatten().fieldErrors
        });
      }

      const match = await prisma.match.findUnique({
        where: { id: request.params.id }
      });
      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      const { innings, over, bucket } = parsed.data;
      if (innings !== match.innings) {
        return reply.code(400).send({ error: "Can only predict the current innings" });
      }

      const legalBalls = await prisma.ball.count({
        where: { matchId: match.id, innings, isLegal: true }
      });
      const currentOver = Math.floor(legalBalls / 6);

      if (over <= currentOver) {
        return reply.code(409).send({
          error: `Over ${over + 1} has already started. Predict an upcoming over.`
        });
      }

      const userId = request.user!.userId;
      const prediction = await prisma.prediction.upsert({
        where: {
          matchId_userId_innings_over: {
            matchId: match.id,
            userId,
            innings,
            over
          }
        },
        update: { bucket },
        create: {
          matchId: match.id,
          userId,
          innings,
          over,
          bucket
        }
      });

      return reply.code(201).send({ prediction });
    }
  );
}
