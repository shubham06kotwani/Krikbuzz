import { GoogleGenAI } from "@google/genai";
import type { BallDTO, ScoreboardDTO } from "@krikbuzz/shared";
import { config } from "../config.js";
import { prisma } from "../plugins/prisma.js";
import { matchHub } from "../ws/hub.js";

const ai = config.geminiApiKey
  ? new GoogleGenAI({ apiKey: config.geminiApiKey })
  : null;

export async function generateBallCommentary(
  matchId: string,
  ballId: string,
  ball: BallDTO,
  scoreboard: ScoreboardDTO
) {
  if (!ai) {
    return;
  }

  try {
    const payload = {
      over: `${ball.over}.${ball.ballInOver}`,
      batter: ball.batter,
      bowler: ball.bowler,
      runs: ball.runs,
      extras: ball.extras,
      extraType: ball.extraType,
      isWicket: ball.isWicket,
      wicketType: ball.wicketType,
      score: `${scoreboard.runs}/${scoreboard.wickets}`
    };

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Write exactly one energetic cricket commentary line of max 18 words. Use only this ball data. Do not invent venues, records, or extra names: ${JSON.stringify(payload)}`,
      config: { temperature: 0.7 }
    });

    const text = (response.text ?? "").replace(/\s+/g, " ").trim();
    if (!text) {
      return;
    }

    await prisma.ball.update({
      where: { id: ballId },
      data: { commentary: text }
    });

    await matchHub.publish(matchId, {
      type: "commentary",
      seq: ball.seq,
      text
    });
  } catch (error) {
    console.warn("Ball commentary failed:", error);
  }
}

export async function generateInningsSummary(matchId: string, innings: number) {
  if (!ai) {
    return;
  }

  try {
    const balls = await prisma.ball.findMany({
      where: { matchId, innings },
      orderBy: { seq: "asc" }
    });

    const batterRuns: Record<string, number> = {};
    let totalRuns = 0;
    let wickets = 0;

    for (const ball of balls) {
      totalRuns += ball.runs + ball.extras;
      batterRuns[ball.batter] = (batterRuns[ball.batter] ?? 0) + ball.runs;
      if (ball.isWicket) {
        wickets += 1;
      }
    }

    const summaryData = {
      innings,
      totalRuns,
      wickets,
      totalDeliveries: balls.length,
      batterRuns
    };

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Summarize this cricket innings in exactly 3 short bullet highlights using only this JSON data: ${JSON.stringify(summaryData)}`,
      config: { temperature: 0.2 }
    });

    const highlights = (response.text ?? "")
      .split("\n")
      .map((line) => line.replace(/^[-*•\d.]+\s*/, "").trim())
      .filter(Boolean)
      .slice(0, 3);

    if (highlights.length === 0) {
      return;
    }

    await matchHub.publish(matchId, {
      type: "summary",
      innings,
      highlights
    });
  } catch (error) {
    console.warn("Innings summary failed:", error);
  }
}