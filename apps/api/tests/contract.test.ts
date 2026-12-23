import { describe, expect, it } from "vitest";

const API_BASE = process.env.API_URL ?? "http://localhost:4000";

async function jsonFetch(path: string, init?: RequestInit) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  const body = (await response.json()) as Record<string, unknown>;
  return { status: response.status, body };
}

describe("Krikbuzz Live API contract", () => {
  const fanEmail = `fan_${Date.now()}@example.com`;
  let fanToken = "";

  it("GET /api/health returns ok", async () => {
    const res = await jsonFetch("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("POST /api/auth/signup creates a fan account", async () => {
    const res = await jsonFetch("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        email: fanEmail,
        password: "password123",
        name: "Test Fan"
      })
    });
    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe("string");
    fanToken = res.body.token as string;
    const user = res.body.user as { role: string };
    expect(user.role).toBe("fan");
  });

  it("POST /api/auth/login returns a token", async () => {
    const res = await jsonFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: fanEmail,
        password: "password123"
      })
    });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");
  });

  it("GET /api/matches returns demo match", async () => {
    const res = await jsonFetch("/api/matches");
    expect(res.status).toBe(200);
    const matches = res.body.matches as { id: string }[];
    expect(matches.some((m) => m.id === "demo")).toBe(true);
  });

  it("GET /api/matches/demo/balls?since=0 returns balls array", async () => {
    const res = await jsonFetch("/api/matches/demo/balls?since=0");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.balls)).toBe(true);
  });

  it("GET /api/matches/demo/leaderboard returns leaderboard array", async () => {
    const res = await jsonFetch("/api/matches/demo/leaderboard");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.leaderboard)).toBe(true);
  });

  it("POST /api/matches/demo/simulate rejects fan role with 403", async () => {
    const res = await jsonFetch("/api/matches/demo/simulate", {
      method: "POST",
      headers: { Authorization: `Bearer ${fanToken}` }
    });
    expect(res.status).toBe(403);
  });

  it("POST /api/matches/demo/ask returns answer string", async () => {
    const res = await jsonFetch("/api/matches/demo/ask", {
      method: "POST",
      body: JSON.stringify({ question: "Who is the top scorer?" })
    });
    expect(res.status).toBe(200);
    expect(typeof res.body.answer).toBe("string");
  });
});