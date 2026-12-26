import type { BallDTO, ScoreboardDTO } from "@krikbuzz/shared";
import { prisma } from "../plugins/prisma.js";
import { matchHub } from "../ws/hub.js";
import { generateAiText, isAiEnabled } from "./ai.js";

function buildFallbackCommentary(ball: BallDTO, scoreboard: ScoreboardDTO): string {
  const actor = `${ball.bowler} to ${ball.batter}`;
  if (ball.isWicket) {
    const method = ball.wicketType ? `${ball.wicketType}` : "out";
    return `OUT! Big breakthrough — ${actor}, ${method}! Pressure swings right back on the batting side (${scoreboard.runs}/${scoreboard.wickets}).`;
  }
  if (ball.extraType === "wide") {
    return `Wide! ${actor}, strays down the line and concedes ${ball.extras} extra run${ball.extras === 1 ? "" : "s"}.`;
  }
  if (ball.extraType === "no_ball") {
    return `No ball! ${actor}, oversteps the crease — ${ball.runs + ball.extras} run${ball.runs + ball.extras === 1 ? "" : "s"} added to the total.`;
  }
  if (ball.runs === 6) {
    return `SIX! Clean strike from ${ball.batter} off ${ball.bowler} — sailed all the way for a maximum! Score moves to ${scoreboard.runs}/${scoreboard.wickets}.`;
  }
  if (ball.runs === 4) {
    return `FOUR! ${actor}, crisp batting from ${ball.batter} and it races away to the boundary. Now ${scoreboard.runs}/${scoreboard.wickets}.`;
  }
  if (ball.runs === 0) {
    return `No run. ${actor}, tight line and length keeps ${ball.batter} quiet on that delivery.`;
  }
  if (ball.runs === 1) {
    return `1 run. ${actor}, nudged into the gap for a quick single to keep the scoreboard ticking.`;
  }
  return `${ball.runs} runs. ${actor}, well-placed stroke and good running between the wickets.`;
}

export async function generateBallCommentary(
  matchId: string,
  ballId: string,
  ball: BallDTO,
  scoreboard: ScoreboardDTO
) {
  let text = "";

  // Reserve free-tier AI quota for the primary demo match, Ask AI, and Chat moderation
  if (isAiEnabled() && matchId === "demo") {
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
        score: `${scoreboard.runs}/${scoreboard.wickets}`,
        overs: scoreboard.overs,
        runRate: scoreboard.runRate
      };

      const outcomeHint = ball.isWicket
        ? "Start with 'OUT!' or 'WICKET!'"
        : ball.runs === 6
          ? "Start with 'SIX!'"
          : ball.runs === 4
            ? "Start with 'FOUR!'"
            : ball.extraType === "wide"
              ? "Start with 'WIDE!'"
              : ball.extraType === "no_ball"
                ? "Start with 'NO BALL!'"
                : ball.runs === 0
                  ? "Start with 'No run.'"
                  : `Start with '${ball.runs} run${ball.runs === 1 ? "" : "s"}.'`;

      const result = await generateAiText({
        prompt: `Write ONE authentic broadcast-style English live ball-by-ball commentary line (max 24 words).
${outcomeHint}
Then mention "${ball.bowler} to ${ball.batter}" and react naturally to the outcome using ONLY the JSON data below.
STRICT RULES:
- Use plain natural English (no quotes, no markdown, no emojis).
- Do NOT invent venues, ball speeds, fielding positions, shot names not supported, pitch details, records, or any other player names.
- Never alter or invent any number.
Data: ${JSON.stringify(payload)}`,
        temperature: 0.65
      });

      text = (result?.text ?? "")
        .replace(/^["']|["']$/g, "")
        .replace(/\s+/g, " ")
        .trim();
    } catch (error) {
      console.warn("Ball commentary AI failed, using fallback:", error);
    }
  }

  if (!text) {
    text = buildFallbackCommentary(ball, scoreboard);
  }

  try {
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
    console.warn("Failed saving/publishing ball commentary:", error);
  }
}

export async function generateInningsSummary(matchId: string, innings: number) {
  if (!isAiEnabled()) {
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

    const result = await generateAiText({
      prompt: `Summarize this cricket innings in exactly 3 short, crisp broadcast-style English highlights using only this JSON data. Do not invent venues, records, or extra names: ${JSON.stringify(summaryData)}`,
      temperature: 0.2
    });

    const highlights = (result?.text ?? "")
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
