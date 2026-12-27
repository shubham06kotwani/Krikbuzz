import Fastify from "fastify";
import cors from "@fastify/cors";
import { WebSocketServer } from "ws";
import { config } from "./config.js";
import { prisma } from "./plugins/prisma.js";
import { redis, redisPub, redisSub } from "./plugins/redis.js";
import { healthRoutes } from "./routes/health.js";
import { authRoutes } from "./routes/auth.js";
import { matchRoutes } from "./routes/matches.js";
import { predictionRoutes } from "./routes/predictions.js";
import { chatRoutes } from "./routes/chat.js";
import { askRoutes } from "./routes/ask.js";
import { simulateRoutes } from "./routes/simulate.js";
import { matchHub, type ClientSocket } from "./ws/hub.js";
import { attachWithReplay } from "./ws/replay.js";
import { startDemoSimulator } from "./services/simulator.js";

async function main() {
  const app = Fastify({ logger: true, trustProxy: true });

  app.addContentTypeParser(
    "application/json",
    { parseAs: "string" },
    (_req, body, done) => {
      const text = typeof body === "string" ? body.trim() : "";
      if (!text) {
        done(null, {});
        return;
      }
      try {
        done(null, JSON.parse(text));
      } catch (err) {
        const error = err as Error & { statusCode?: number };
        error.statusCode = 400;
        done(error, undefined);
      }
    }
  );

  await app.register(cors, {
    origin: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
  });

  await app.register(healthRoutes);
  await app.register(authRoutes);
  await app.register(matchRoutes);
  await app.register(predictionRoutes);
  await app.register(chatRoutes);
  await app.register(askRoutes);
  await app.register(simulateRoutes);

  await app.listen({ port: config.port, host: "0.0.0.0" });

  const wss = new WebSocketServer({ server: app.server, path: "/ws" });

  wss.on("connection", (ws, req) => {
    const url = new URL(req.url ?? "/ws", "http://localhost");
    const matchId = url.searchParams.get("matchId")?.trim() || "demo";
    const rawSince = Number(url.searchParams.get("since") ?? "0");
    const sinceSeq = Number.isFinite(rawSince) && rawSince > 0 ? Math.floor(rawSince) : 0;

    const client: ClientSocket = {
      ws,
      matchId,
      replaying: true,
      pending: []
    };

    const cleanup = () => {
      matchHub.unregister(client);
    };

    ws.on("close", cleanup);
    ws.on("error", cleanup);

    attachWithReplay(client, sinceSeq).catch((error) => {
      app.log.error(error, "WebSocket replay failed");
      cleanup();
      if (ws.readyState === ws.OPEN) {
        ws.close(1011, "Replay failed");
      }
    });
  });

  const stopSimulator = config.enableSimulator
    ? startDemoSimulator("demo", 3000)
    : null;

  app.log.info(`Krikbuzz Live API listening on http://localhost:${config.port}`);

  const shutdown = async (signal: string) => {
    app.log.info(`Received ${signal}, shutting down...`);
    stopSimulator?.();
    wss.close();
    await app.close();
    await prisma.$disconnect();
    redis.disconnect();
    redisPub.disconnect();
    redisSub.disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error("Fatal server error:", error);
  process.exit(1);
});
