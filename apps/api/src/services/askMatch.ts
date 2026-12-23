import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";
import { prisma } from "../plugins/prisma.js";
import { computeScoreboard } from "./matchEngine.js";

const ai = config.geminiApiKey
  ? new GoogleGenAI({ apiKey: config.geminiApiKey })
  : null;

interface MatchContext {
  title: string;
  teamA: string;
  teamB: string;
  status: string;
  score: string;
  overs: string;
  runRate: number;
  innings: number;
  topBatters: { batter: string; runs: number; balls: number }[];
  topBowlers: { bowler: string; wickets: number; runsConceded: number }[];
  recentBalls: {
    seq: number;
    over: string;
    batter: string;
    bowler: string;
    runs: number;
    extras: number;
    extraType: string | null;
    isWicket: boolean;
    wicketType: string | null;
  }[];
}

function buildFallbackAnswer(question: string, ctx: MatchContext): string {
  const q = question.toLowerCase();

  if (q.includes("top scorer") || q.includes("most runs") || q.includes("leading batter")) {
    const top = ctx.topBatters[0];
    if (!top) {
      return "No runs have been scored yet in this match.";
    }
    return `${top.batter} is the top scorer with ${top.runs} runs off ${top.balls} balls.`;
  }

  if (q.includes("wicket") || q.includes("bowler")) {
    const topBowler = ctx.topBowlers[0];
    if (!topBowler || topBowler.wickets === 0) {
      return `No wickets have fallen yet. Current score is ${ctx.score} in ${ctx.overs} overs.`;
    }
    return `${topBowler.bowler} leads the bowling with ${topBowler.wickets} wicket${topBowler.wickets === 1 ? "" : "s"} for ${topBowler.runsConceded} runs.`;
  }

  if (q.includes("run rate") || q.includes("crr")) {
    return `Current run rate is ${ctx.runRate.toFixed(2)} (${ctx.score} in ${ctx.overs} overs).`;
  }

  if (q.includes("last") || q.includes("recent")) {
    const last = ctx.recentBalls[ctx.recentBalls.length - 1];
    if (!last) {
      return "No deliveries have been bowled yet.";
    }
    const outcome = last.isWicket
      ? `Wicket (${last.wicketType ?? "out"})`
      : `${last.runs + last.extras} run${last.runs + last.extras === 1 ? "" : "s"}${last.extraType ? ` (${last.extraType})` : ""}`;
    return `Last ball (${last.over}): ${last.bowler} to ${last.batter} — ${outcome}. Score is ${ctx.score}.`;
  }

  const topBatter = ctx.topBatters[0];
  const topLine = topBatter
    ? ` Top scorer: ${topBatter.batter} (${topBatter.runs} off ${topBatter.balls}).`
    : "";
  return `${ctx.title}: ${ctx.score} in ${ctx.overs} overs (CRR ${ctx.runRate.toFixed(2)}).${topLine}`;
}

export async function answerMatchQuestion(
  matchId: string,
  question: string
): Promise<string> {
  const match = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
  const scoreboard = await computeScoreboard(matchId);
  const balls = await prisma.ball.findMany({
    where: { matchId, innings: match.innings },
    orderBy: { seq: "asc" }
  });

  const batterStats = new Map<string, { runs: number; balls: number }>();
  const bowlerStats = new Map<string, { wickets: number; runsConceded: number }>();

  for (const ball of balls) {
    const batter = batterStats.get(ball.batter) ?? { runs: 0, balls: 0 };
    batter.runs += ball.runs;
    if (ball.extraType !== "wide") {
      batter.balls += 1;
    }
    batterStats.set(ball.batter, batter);

    const bowler = bowlerStats.get(ball.bowler) ?? { wickets: 0, runsConceded: 0 };
    if (ball.isWicket && ball.wicketType !== "run out") {
      bowler.wickets += 1;
    }
    if (ball.extraType !== "bye" && ball.extraType !== "leg_bye") {
      bowler.runsConceded += ball.runs + ball.extras;
    }
    bowlerStats.set(ball.bowler, bowler);
  }

  const topBatters = [...batterStats.entries()]
    .map(([batter, stat]) => ({ batter, ...stat }))
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 5);

  const topBowlers = [...bowlerStats.entries()]
    .map(([bowler, stat]) => ({ bowler, ...stat }))
    .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
    .slice(0, 5);

  const recentBalls = balls.slice(-5).map((ball) => ({
    seq: ball.seq,
    over: `${ball.over}.${ball.ballInOver}`,
    batter: ball.batter,
    bowler: ball.bowler,
    runs: ball.runs,
    extras: ball.extras,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType
  }));

  const context: MatchContext = {
    title: match.title,
    teamA: match.teamA,
    teamB: match.teamB,
    status: match.status,
    score: `${scoreboard.runs}/${scoreboard.wickets}`,
    overs: scoreboard.overs,
    runRate: scoreboard.runRate,
    innings: scoreboard.innings,
    topBatters,
    topBowlers,
    recentBalls
  };

  if (!ai) {
    return buildFallbackAnswer(question, context);
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `You are Krikbuzz Live's match assistant. Answer the user's question concisely in 1-2 sentences using ONLY the match data below. If the data cannot answer it, say you don't have that information yet.

Match data: ${JSON.stringify(context)}
Question: ${question}`,
      config: { temperature: 0.2 }
    });

    const answer = (response.text ?? "").trim();
    return answer || buildFallbackAnswer(question, context);
  } catch (error) {
    console.warn("Ask match AI failed, using fallback:", error);
    return buildFallbackAnswer(question, context);
  }
}
