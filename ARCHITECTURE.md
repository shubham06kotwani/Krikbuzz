# Krikbuzz Live — Architecture & Design Notes

## System Diagram

```mermaid
flowchart LR
    Web["Next.js Web App (PWA)\nZustand + IndexedDB + Light/Dark UI"]
    Nginx["Nginx Reverse Proxy\n/api, /ws, /"]
    API1["Fastify API + WS Hub #1\nBall Simulator (demo)"]
    API2["Fastify API + WS Hub #2\n(Horizontal Scale)"]
    PG[("PostgreSQL 16\nPrisma ORM")]
    Redis[("Redis 7\nPub/Sub + Rate Limits")]
    AI["Dual AI Router\nGemini 3.5 Flash-Lite + Groq GPT-OSS 20B"]

    Web -- "HTTPS REST + WS (/ws?matchId&since)" --> Nginx
    Nginx --> API1
    Nginx --> API2
    API1 -- "Transactions (seq, balls, predictions, chat)" --> PG
    API2 -- "Transactions" --> PG
    API1 -- "Publish match:*" --> Redis
    API2 -- "Publish match:*" --> Redis
    Redis -- "Fan-out to all rooms" --> API1
    Redis -- "Fan-out to all rooms" --> API2
    API1 -. "Async commentary / moderation / Q&A" .-> AI
```

---

## Data Model

```mermaid
erDiagram
    User ||--o{ Prediction : places
    User ||--o{ ChatMessage : sends
    Match ||--o{ Ball : records
    Match ||--o{ Prediction : receives
    Match ||--o{ ChatMessage : hosts

    User {
        string id PK
        string email UK
        string passwordHash
        string name
        enum role "fan | admin"
        datetime createdAt
    }

    Match {
        string id PK
        string title
        string teamA
        string teamB
        string status "live"
        int innings
        int lastSeq
    }

    Ball {
        string id PK
        string matchId FK
        int seq "Unique per match"
        int innings
        int over
        int ballInOver
        string batter
        string bowler
        int runs
        int extras
        string extraType
        boolean isLegal
        boolean isWicket
        string wicketType
        string commentary
        datetime createdAt
    }

    Prediction {
        string id PK
        string matchId FK
        string userId FK
        int innings
        int over
        string bucket "0-5 | 6-10 | 11+"
        int points
        datetime createdAt
    }

    ChatMessage {
        string id PK
        string matchId FK
        string userId FK
        string text
        datetime createdAt
    }
```

Key constraints:
- `Ball`: `@@unique([matchId, seq])` and `@@index([matchId, seq])` guarantee strict ordering and fast `?since=<seq>` replay queries.
- `Prediction`: `@@unique([matchId, userId, innings, over])` prevents double predictions at the database layer.
- `ChatMessage`: `@@index([matchId, createdAt])` keeps initial chat hydration fast.

---

## Walkthrough Q&A

### 1. How does a reconnecting fan get every missed ball without duplicates or gaps?
1. The client stores the highest processed `seq` in Zustand (`lastSeq`) and persists the match snapshot to **IndexedDB** (`offlineCache.ts`).
2. When the socket reconnects, it connects to `/ws?matchId=<id>&since=<lastSeq>` with exponential backoff + jitter.
3. On the server (`apps/api/src/ws/replay.ts`):
   - The socket is immediately registered in `matchHub` with `replaying = true` so any live events arriving during the DB read are queued in `client.pending` instead of sent early.
   - Prisma fetches all balls where `seq > sinceSeq`, ordered ascending.
   - Missed balls are sent sequentially while tracking `highestSentSeq`.
   - Buffered `client.pending` messages are drained in order, skipping any `ball` event with `seq <= highestSentSeq` to prevent duplicates.
   - `replaying` flips to `false`, and live events flow normally.
4. On the client (`matchStore.ts`), `applyBall` also deduplicates by `seq`, giving end-to-end idempotency.

### 2. How do we stop the AI from inventing stats or blocking the live feed?
- **Non-blocking delivery:** `recordBall()` persists the ball and publishes the scoreboard immediately over Redis Pub/Sub. `generateBallCommentary()` runs asynchronously (`void ...`) and later sends a `{ type: "commentary", seq, text }` patch event.
- **Strict grounding:**
  - Commentary receives only the single delivery JSON (batter, bowler, runs, extras, wicket, score, overs, run rate) with explicit instructions not to invent venues, shot details, speeds, records, or player names.
  - **Ask the Match** aggregates exact stats from PostgreSQL (`topBatters`, `topBowlers`, `recentBalls`, `score`, `overs`, `runRate`) at temperature `0.2` and instructs the model to refuse anything not present in that JSON.
- **Dual-provider resilience:** `services/ai.ts` balances requests across **Gemini** and **Groq** (`AI_PROVIDER=auto`). If either hits a `429`/quota limit, it cools down for 15 minutes and immediately fails over to the other provider — falling back to deterministic grounded templates only if both are unavailable.

### 3. What breaks first at 100,000 concurrent fans, and how would we scale it?
1. **Single-process WebSocket memory & event loop:** 100k TLS/WS sockets and `JSON.stringify` fan-out on one Node instance saturates CPU and memory.
   - *Fix:* Run multiple stateless WS gateway nodes behind a load balancer, serialize each match event **once** per publish, and use Redis Pub/Sub (or NATS/Kafka) between scorer API and gateways.
2. **PostgreSQL read stampede on reconnects:** If 20k fans drop and reconnect together (e.g., mobile cell handover), hitting `prisma.ball.findMany` for every socket overwhelms Postgres.
   - *Fix:* Keep the last ~120 balls per match in a **Redis Sorted Set / Stream** (or in-memory ring buffer per gateway) keyed by `seq`, serving `?since=<seq>` from memory; fall back to Postgres only for deep historical replays.
3. **LLM rate limits & cost:** Generating commentary per match scales with matches, not fans, *except* fan chat moderation and **Ask the Match** scale with fan activity.
   - *Fix:* Cache common **Ask the Match** answers per `(matchId, lastSeq, normalizedQuestion)` in Redis, run a fast local profanity/spam pre-filter before calling LLM moderation, and batch non-critical moderation checks.
4. **Broadcast amplification:** Calling `computeScoreboard()` by scanning all balls on every delivery grows linearly with match length.
   - *Fix:* Maintain incremental innings totals in Redis/DB inside the ball transaction instead of full-table scans.

---

## Key Trade-offs

| Decision | Choice | Why | Trade-off |
| :--- | :--- | :--- | :--- |
| Native `ws` vs Socket.IO | Native `ws` | Smaller payload, exact `/ws?matchId&since=` contract compliance, low overhead on 2G | Manual reconnect/backoff + room map code |
| Dual AI REST router | `@google/genai` + `fetch` to Groq OpenAI-compatible API | Zero extra SDK deps, avoids single-provider free-tier exhaustion | In-memory cooldown map (per API instance) |
| SVG/CSS Analytics | Pure SVG worm + CSS Manhattan bars | Zero chart bundle bloat, instant light/dark theming, mobile-fast | Fewer interactive zoom/pan gestures than a heavy charting lib |
| Scoreboard calculation | Derived from stored balls | Guaranteed consistency with sequence history and replay | More DB reads at very large scale (easy to cache later) |
| Theme default | Light mode (Midnight Cobalt + Electric Saffron + Cyan) + persistent dark toggle | Original broadcast-style look (distinct from Cricbuzz green), crisp daytime readability | Requires dual Tailwind classes on every component |
