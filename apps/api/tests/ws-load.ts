import WebSocket from "ws";

const BASE_URL = process.env.WS_URL ?? "ws://localhost:4000";
const MATCH_ID = process.env.MATCH_ID ?? "demo";
const CLIENT_COUNT = 50;

const sockets: WebSocket[] = [];
const arrivals = new Map<number, number[]>();
const seenPerClient = Array.from({ length: CLIENT_COUNT }, () => new Set<number>());

let maxSpreadMs = 0;

function connectClient(index: number, since: number) {
  const url = `${BASE_URL}/ws?matchId=${MATCH_ID}&since=${since}`;
  const ws = new WebSocket(url);
  sockets[index] = ws;

  ws.on("message", (buffer) => {
    const message = JSON.parse(buffer.toString()) as { type?: string; seq?: number };
    if (message.type !== "ball" || typeof message.seq !== "number") {
      return;
    }

    const seq = message.seq;
    seenPerClient[index].add(seq);

    const now = Date.now();
    const times = arrivals.get(seq) ?? [];
    times.push(now);
    arrivals.set(seq, times);

    if (times.length === CLIENT_COUNT) {
      const spread = Math.max(...times) - Math.min(...times);
      if (spread > maxSpreadMs) {
        maxSpreadMs = spread;
      }
      const status = spread <= 1000 ? "PASS" : "FAIL";
      console.log(
        `[${status}] seq=${seq} reached ${CLIENT_COUNT} clients in ${spread}ms (max=${maxSpreadMs}ms)`
      );
    }
  });

  ws.on("error", (error) => {
    console.error(`Client ${index} error:`, error.message);
  });
}

for (let i = 0; i < CLIENT_COUNT; i++) {
  connectClient(i, 0);
}

setTimeout(() => {
  const testIndex = 0;
  const lastSeq = Math.max(0, ...seenPerClient[testIndex]);
  console.log(`Simulating disconnect on client 0 at seq=${lastSeq}`);
  sockets[testIndex].close();

  setTimeout(() => {
    console.log(`Reconnecting client 0 with since=${lastSeq}`);
    connectClient(testIndex, lastSeq);
  }, 5000);
}, 6000);

process.on("SIGINT", () => {
  for (const ws of sockets) {
    ws.close();
  }
  process.exit(0);
});