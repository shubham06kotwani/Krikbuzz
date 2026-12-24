import WebSocket from "ws";

const BASE_URL = process.env.WS_URL ?? "ws://localhost:4000";
const MATCH_ID = process.env.MATCH_ID ?? "demo";
const CLIENT_COUNT = Math.max(1, Number(process.env.CLIENTS ?? "50") || 50);
const DURATION_SEC = Math.max(10, Number(process.env.DURATION_SEC ?? "25") || 25);
const MAX_SPREAD_MS = 1000;

const sockets: WebSocket[] = [];
const arrivals = new Map<number, Map<number, number>>();
const seenPerClient = Array.from({ length: CLIENT_COUNT }, () => new Set<number>());

let openCount = 0;
let peakOpen = 0;
let errorCount = 0;
let duplicateCount = 0;
let maxSpreadMs = 0;
let passedSeqs = 0;
let failedSeqs = 0;
let replayClientLastSeq = 0;
let replayTriggered = false;
let replayedReceived = 0;
let shuttingDown = false;
const reportedSeqs = new Set<number>();
const replaySeqs = new Set<number>();

function connectClient(index: number, since: number, isReplay = false) {
  const url = `${BASE_URL}/ws?matchId=${encodeURIComponent(MATCH_ID)}&since=${since}`;
  const ws = new WebSocket(url);
  sockets[index] = ws;

  ws.on("open", () => {
    openCount += 1;
    if (openCount > peakOpen) {
      peakOpen = openCount;
    }
    if (isReplay) {
      console.log(`Reconnected client ${index} with since=${since}`);
    }
  });

  ws.on("message", (buffer) => {
    let message: { type?: string; seq?: number };
    try {
      message = JSON.parse(buffer.toString()) as { type?: string; seq?: number };
    } catch {
      return;
    }

    if (message.type !== "ball" || typeof message.seq !== "number") {
      return;
    }

    const seq = message.seq;

    if (isReplay && seq > since) {
      replayedReceived += 1;
      replaySeqs.add(seq);
    }

    if (seenPerClient[index].has(seq)) {
      duplicateCount += 1;
      return;
    }
    seenPerClient[index].add(seq);

    if (replaySeqs.has(seq) || (index === 0 && replayTriggered)) {
      return;
    }

    const now = Date.now();
    let perSeq = arrivals.get(seq);
    if (!perSeq) {
      perSeq = new Map<number, number>();
      arrivals.set(seq, perSeq);
    }
    perSeq.set(index, now);

    const expectedLiveCount = replayTriggered ? CLIENT_COUNT - 1 : CLIENT_COUNT;
    if (perSeq.size >= expectedLiveCount && !reportedSeqs.has(seq)) {
      reportedSeqs.add(seq);
      const times = [...perSeq.values()];
      const spread = Math.max(...times) - Math.min(...times);
      if (spread > maxSpreadMs) {
        maxSpreadMs = spread;
      }
      const status = spread <= MAX_SPREAD_MS ? "PASS" : "FAIL";
      if (status === "PASS") {
        passedSeqs += 1;
      } else {
        failedSeqs += 1;
      }
      console.log(
        `[${status}] seq=${seq} reached ${perSeq.size} live clients in ${spread}ms (max=${maxSpreadMs}ms)`
      );
    }
  });

  ws.on("error", (error) => {
    errorCount += 1;
    if (errorCount <= 10) {
      console.error(`Client ${index} error:`, error.message);
    }
  });

  ws.on("close", () => {
    openCount = Math.max(0, openCount - 1);
  });
}

function printSummaryAndExit() {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  for (const ws of sockets) {
    try {
      ws.close();
    } catch {
      // ignore close errors during teardown
    }
  }

  let clientsWithGaps = 0;
  let totalMissing = 0;
  for (let i = 0; i < CLIENT_COUNT; i++) {
    const seqs = [...seenPerClient[i]].sort((a, b) => a - b);
    if (seqs.length <= 1) {
      continue;
    }
    const minSeq = seqs[0];
    const maxSeq = seqs[seqs.length - 1];
    const expected = maxSeq - minSeq + 1;
    const missing = Math.max(0, expected - seqs.length);
    if (missing > 0) {
      clientsWithGaps += 1;
      totalMissing += missing;
    }
  }

  // Ensure clients have no missing seqs in their range
  const ok =
    errorCount === 0 &&
    duplicateCount === 0 &&
    totalMissing === 0 &&
    failedSeqs === 0 &&
    peakOpen >= CLIENT_COUNT;

  console.log("\n=== WebSocket Load Test Summary ===");
  console.log(`Target:             ${BASE_URL}/ws?matchId=${MATCH_ID}`);
  console.log(`Clients:            ${peakOpen}/${CLIENT_COUNT} peak connected`);
  console.log(`Duration:           ${DURATION_SEC}s`);
  console.log(`Seqs broadcast:     ${passedSeqs} PASS, ${failedSeqs} FAIL (limit ${MAX_SPREAD_MS}ms)`);
  console.log(`Max fan-out spread: ${maxSpreadMs}ms`);
  console.log(`Duplicates:         ${duplicateCount}`);
  console.log(`Gaps/missing balls: ${totalMissing} across ${clientsWithGaps} clients`);
  console.log(`Socket errors:      ${errorCount}`);
  console.log(`Replay check:       ${replayTriggered ? `reconnected at seq=${replayClientLastSeq}, received ${replayedReceived} missed/live balls` : "not triggered"}`);
  console.log(`Overall:            ${ok ? "PASS" : "CHECK WARNINGS ABOVE"}`);

  process.exit(ok ? 0 : 1);
}

console.log(`Starting WS load test: ${CLIENT_COUNT} clients for ${DURATION_SEC}s -> ${BASE_URL}/ws?matchId=${MATCH_ID}`);
for (let i = 0; i < CLIENT_COUNT; i++) {
  connectClient(i, 0);
}

const reconnectTimers: ReturnType<typeof setTimeout>[] = [];
const disconnectTimer = setTimeout(() => {
  replayTriggered = true;
  const testIndex = 0;
  replayClientLastSeq = Math.max(0, ...seenPerClient[testIndex]);
  console.log(`Simulating disconnect on client ${testIndex} at seq=${replayClientLastSeq}`);
  sockets[testIndex]?.close();

  reconnectTimers.push(
    setTimeout(() => {
      if (!shuttingDown) {
        connectClient(testIndex, replayClientLastSeq, true);
      }
    }, 5000)
  );
}, Math.min(6000, Math.floor(DURATION_SEC * 250)));

const endTimer = setTimeout(() => {
  clearTimeout(disconnectTimer);
  for (const t of reconnectTimers) {
    clearTimeout(t);
  }
  printSummaryAndExit();
}, DURATION_SEC * 1000);

process.on("SIGINT", () => {
  clearTimeout(disconnectTimer);
  clearTimeout(endTimer);
  for (const t of reconnectTimers) {
    clearTimeout(t);
  }
  printSummaryAndExit();
});
