# Krikbuzz Live

A real-time, mobile-first cricket match centre built for sub-second live updates, reconnect replay without missing a ball, Cricbuzz-style AI commentary, visual match analytics, over predictions, moderated fan chat, and offline/2G resilience.

---

## Quick Start

### 1. Prerequisites
- Node.js 20+ (tested on Node 22)
- Docker Desktop (for PostgreSQL 16 and Redis 7)

### 2. Configure Environment
Copy `.env.example` to `apps/api/.env` and add at least one AI API key (both recommended for round-robin load balancing and automatic failover):

```env
PORT=4000
DATABASE_URL=postgresql://krikbuzz:krikbuzz_dev_password@localhost:5432/krikbuzz?schema=public
REDIS_URL=redis://localhost:6379
JWT_SECRET=krikbuzz-dev-secret-change-me

AI_PROVIDER=auto
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b

ENABLE_SIMULATOR=true
```

> `apps/api/.env` is gitignored — never commit real keys.

### 3. Install, Start Infra & Seed Database
```powershell
npm install
npm run dev:infra
npm run build:shared
npm --workspace=apps/api run db:push
npm --workspace=apps/api run db:seed
```

### 4. Run API & Web
```powershell
# Terminal 1 (API on http://localhost:4000)
npm run dev:api

# Terminal 2 (Web on http://localhost:3000)
npm run dev:web
```

### 5. Run Tests
```powershell
# Unit + live API contract tests (with API running)
npm --workspace=apps/api test

# 50-client WebSocket fan-out + reconnect replay load test
npx --workspace=apps/api tsx tests/ws-load.ts
```

---

## Test Logins (Seeded)

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Fan** | `fan@krikbuzz.live` | `fan1234` | Over predictions, leaderboard, moderated fan chat, Ask AI |
| **Admin (Umpire)** | `admin@krikbuzz.live` | `admin1234` | All fan capabilities + `POST /api/matches/:id/simulate` (**Umpire Panel** controls) |

One-click **Demo Fan** and **Demo Admin** buttons are also available on `/login`.

---

## Required API & WebSocket Contract

| Endpoint / Channel | Method | Auth | Response / Notes |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | `{ "status": "ok" }` |
| `/api/auth/signup` | `POST` | Public | `{ email, password, name }` → `{ token, user }` (`role: "fan"`) |
| `/api/auth/login` | `POST` | Public | `{ email, password }` → `{ token, user }` |
| `/api/matches` | `GET` | Public | `{ matches: [...] }` (includes always-live `demo` match) |
| `/api/matches/:id/balls?since=<seq>` | `GET` | Public | `{ balls: [...] }` strictly after `seq`, ascending |
| `/ws?matchId=<id>&since=<seq>` | `WS` | Public | Replays missed balls in order, then streams live `{ type: "ball", seq, ... }` |
| `/api/matches/:id/predictions` | `POST` | Bearer | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`), locked once over starts |
| `/api/matches/:id/leaderboard` | `GET` | Public | `{ leaderboard: [...] }` top 25 |
| `/api/matches/:id/chat` | `POST` | Bearer | `{ text }` — 5 msgs / 10s rate limit (`429`), AI moderation (`422`) |
| `/api/matches/:id/ask` | `POST` | Public | `{ question }` → `{ answer }` strictly grounded in DB stats |
| `/api/matches/:id/simulate` | `POST` | Admin | Bowls next ball immediately (`403` for fan role) |

---

## Feature Status

### Mandatory
- [x] **M1 Auth & Roles:** JWT Bearer auth, bcrypt password hashing, server-enforced `fan` and `admin` roles.
- [x] **M2 Live Feed:** Atomic monotonic `seq` per match, legal-ball overs (`0.1`–`20.0`), run rate calculated from stored balls.
- [x] **M3 Realtime:** WebSocket fan-out via Redis Pub/Sub; buffered reconnect replay using `?since=<seq>`.
- [x] **M4 Predictions:** Upcoming-over locking, unique constraint `(matchId, userId, innings, over)`, 10 pts exact / 3 pts adjacent / 0 pts otherwise, live leaderboard updates.
- [x] **M5 Fan Chat:** Realtime Redis-broadcast chat, 5 msgs / 10s Redis counter rate limit (`HTTP 429`), AI abuse moderation (`HTTP 422`).
- [x] **M6 AI:** Dual Gemini + Groq provider router (`AI_PROVIDER=auto`) with round-robin balancing and cooldown failover. Non-blocking Cricbuzz-style English commentary per ball and strictly grounded **Ask the Match** Q&A with deterministic fallback.
- [x] **M7 Product Quality:** Mobile-first & responsive desktop layout, loading/empty/error states, ARIA labels, `aria-live` score updates, keyboard-friendly controls.

### Good to Have
- [x] **G1 Multi-instance WS scaling:** Hub publishes/subscribes via Redis `match:*` channels (load-balanced via `nginx/nginx.conf`).
- [x] **G2 AI Innings Summary:** 3 grounded highlights emitted on innings end.

### Bonus & UX Enhancements
- [x] **PWA & Offline Scorecard:** Web app manifest, service worker (prod), IndexedDB match snapshot cache, 2G Low-Data Mode toggle.
- [x] **Browser Wicket Alerts:** Optional Notification API alerts triggered on wicket deliveries.
- [x] **Voice "Ask the Match":** Web Speech API (`useVoiceAsk`) with live recording indicator.
- [x] **Sticky Score Ticker:** Pinned `LIVE`, score, overs, CRR, RRR, and recent 6-ball timeline while scrolling commentary.
- [x] **Win Probability Bar:** Animated tug-of-war momentum bar below the main score.
- [x] **Visual Match Analytics Tab:** Runs-per-over bar chart (with wicket dots), cumulative score progression SVG chart, ball breakdown bar, and phase run rates (Powerplay / Middle / Death).
- [x] **Event Micro-Animations:** Subtle pulse/shake animations on 4s, 6s, wickets, and 50-run milestones.
- [x] **Light & Dark Mode:** Original Midnight Cobalt, Electric Saffron, and Cyan sports-broadcast palette with a crisp light default and persistent dark mode toggle in the top bar.

---

## AI Usage Log

| Feature | Provider / Model | Grounding & Guardrails | Fallback |
| :--- | :--- | :--- | :--- |
| Ball-by-ball commentary | `gemini-3.5-flash-lite` + `openai/gpt-oss-20b` (round-robin) | Prompt passes only JSON ball data (`over`, `batter`, `bowler`, `runs`, `extras`, `isWicket`, `score`, `runRate`); forbids inventing venues, speeds, or extra names. Non-blocking (`void` fire-and-forget). | Deterministic Cricbuzz-style English commentary template |
| Innings summary | Same dual router | Summarizes only aggregated innings JSON in exactly 3 short bullets | Skipped gracefully if unavailable |
| Fan chat moderation | Same dual router (`json: true`, `temperature: 0`) | Strict JSON schema `{"allowed": boolean, "reason": string}`; friendly banter allowed; abuse returns HTTP `422` | Fails open with `"moderation_unavailable"` to avoid blocking legitimate fans |
| Ask the Match Q&A | Same dual router (`temperature: 0.2`) | Receives computed live context (`topBatters`, `topBowlers`, `recentBalls`, `score`, `overs`, `runRate`); instructed to refuse unanswerable questions | Rule-based stat formatter covering top scorer, wickets/bowlers, CRR, and last ball |

*(Project scaffold, dual-provider AI routing, visual SVG analytics, dual light/dark UI, and documentation were developed with AI coding assistance and verified via TypeScript builds, Next.js build checks, live provider probes, and Vitest unit tests.)*
