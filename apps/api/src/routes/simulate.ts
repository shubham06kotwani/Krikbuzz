import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../plugins/prisma.js";
import { requireRole } from "../plugins/auth.js";
import {
  recordBall,
  resetDemoMatch,
  startSecondInnings
} from "../services/matchEngine.js";
import {
  generateBallForOutcome,
  generateRandomBall,
  type SimulateOutcome
} from "../services/simulator.js";

const simulateBodySchema = z
  .object({
    action: z.enum(["next_innings", "reset"]).optional(),
    outcome: z
      .enum(["0", "1", "2", "4", "6", "wicket", "wide", "no_ball"])
      .optional()
  })
  .optional();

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

      const parsed = simulateBodySchema.safeParse(request.body);
      const action = parsed.success ? parsed.data?.action : undefined;

      if (action === "next_innings") {
        const res = await startSecondInnings(match.id);
        return reply.code(200).send(res);
      }

      if (action === "reset") {
        await resetDemoMatch(match.id);
        return reply.code(200).send({ reset: true });
      }

      const outcome: SimulateOutcome | undefined = parsed.success
        ? parsed.data?.outcome
        : undefined;

      const ballInput = outcome
        ? generateBallForOutcome(outcome)
        : generateRandomBall();

      const result = await recordBall(match.id, ballInput);
      if (result.matchEnded) {
        await resetDemoMatch(match.id);
      }

      return reply.code(200).send(result);
    }
  );
}
