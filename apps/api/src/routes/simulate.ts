import type { FastifyInstance } from "fastify";
import { prisma } from "../plugins/prisma.js";
import { requireRole } from "../plugins/auth.js";
import { recordBall, resetDemoMatch } from "../services/matchEngine.js";
import { generateRandomBall } from "../services/simulator.js";

export async function simulateRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    "/api/matches/:id/simulate",
    { preHandler: requireRole("admin") },
    async (request, reply) => {
      const match = await prisma.match.findUnique({
        where: { id: request.params.id },
        select: { id: true }
      });
      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      const result = await recordBall(match.id, generateRandomBall());
      if (result.inningsEnded) {
        await resetDemoMatch(match.id);
      }

      return reply.code(200).send(result);
    }
  );
}
