import {
  calcRunRate,
  formatOvers,
  scorePrediction,
  type BallDTO,
  type ExtraType,
  type LeaderboardEntry,
  type PredictionBucket,
  type ScoreboardDTO
} from "@krikbuzz/shared";
import { prisma } from "../plugins/prisma.js";
import { redis } from "../plugins/redis.js";
import { matchHub } from "../ws/hub.js";
import { generateBallCommentary, generateInningsSummary } from "./commentary.js";

export interface BallInput {
  batter: string;
  bowler: string;
  runs: number;
  extras?: number;
  extraType?: ExtraType;
  isWicket?: boolean;
  wicketType?: string | null;
}

export async function computeScoreboard(matchId: string): Promise<ScoreboardDTO> {
  const match = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
  const balls = await prisma.ball.findMany({
    where: { matchId, innings: match.innings },
    select: { runs: true, extras: true, isLegal: true, isWicket: true }
  });

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const ball of balls) {
    runs += ball.runs + ball.extras;
    if (ball.isWicket) {
      wickets += 1;
    }
    if (ball.isLegal) {
      legalBalls += 1;
    }
  }

  let target: number | null = null;
  if (match.innings === 2) {
    const inn1Balls = await prisma.ball.findMany({
      where: { matchId, innings: 1 },
      select: { runs: true, extras: true }
    });
    const inn1Runs = inn1Balls.reduce((sum, b) => sum + b.runs + b.extras, 0);
    target = inn1Runs + 1;
  }

  return {
    innings: match.innings,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calcRunRate(runs, legalBalls),
    lastSeq: match.lastSeq,
    target
  };
}

export async function getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const grouped = await prisma.prediction.groupBy({
    by: ["userId"],
    where: { matchId, points: { not: null } },
    _sum: { points: true },
    orderBy: { _sum: { points: "desc" } },
    take: 25
  });

  if (grouped.length === 0) {
    return [];
  }

  const users = await prisma.user.findMany({
    where: { id: { in: grouped.map((row) => row.userId) } },
    select: { id: true, name: true }
  });

  const nameMap = new Map(users.map((user) => [user.id, user.name]));

  return grouped.map((row) => ({
    userId: row.userId,
    name: nameMap.get(row.userId) ?? "Fan",
    points: row._sum.points ?? 0
  }));
}

async function scoreOverPredictions(matchId: string, innings: number, over: number) {
  const overBalls = await prisma.ball.findMany({
    where: { matchId, innings, over },
    select: { runs: true, extras: true }
  });

  const totalOverRuns = overBalls.reduce((sum, ball) => sum + ball.runs + ball.extras, 0);

  const pending = await prisma.prediction.findMany({
    where: { matchId, innings, over, points: null }
  });

  if (pending.length > 0) {
    await prisma.$transaction(
      pending.map((prediction) =>
        prisma.prediction.update({
          where: { id: prediction.id },
          data: {
            points: scorePrediction(prediction.bucket as PredictionBucket, totalOverRuns)
          }
        })
      )
    );
  }

  const entries = await getLeaderboard(matchId);
  await matchHub.publish(matchId, { type: "leaderboard", entries });
}

export async function recordBall(matchId: string, input: BallInput) {
  const extraType = input.extraType ?? null;
  const isLegal = extraType !== "wide" && extraType !== "no_ball";

  const txResult = await prisma.$transaction(async (tx) => {
    const match = await tx.match.update({
      where: { id: matchId },
      data: { lastSeq: { increment: 1 } }
    });

    const legalBefore = await tx.ball.count({
      where: { matchId, innings: match.innings, isLegal: true }
    });

    const over = Math.floor(legalBefore / 6);
    const ballInOver = (legalBefore % 6) + (isLegal ? 1 : 0);

    const created = await tx.ball.create({
      data: {
        matchId,
        seq: match.lastSeq,
        innings: match.innings,
        over,
        ballInOver: Math.max(1, ballInOver),
        batter: input.batter,
        bowler: input.bowler,
        runs: input.runs,
        extras: input.extras ?? 0,
        extraType,
        isLegal,
        isWicket: input.isWicket ?? false,
        wicketType: input.wicketType ?? null
      }
    });

    const legalAfter = legalBefore + (isLegal ? 1 : 0);
    const overCompleted = isLegal && legalAfter % 6 === 0;
    const wicketsNow = await tx.ball.count({
      where: { matchId, innings: match.innings, isWicket: true }
    });
    const inningsEnded = wicketsNow >= 10 || legalAfter >= 120;

    return { created, match, overCompleted, completedOver: over, inningsEnded };
  });

  const scoreboard = await computeScoreboard(matchId);
  const ballDTO: BallDTO = {
    seq: txResult.created.seq,
    innings: txResult.created.innings,
    over: txResult.created.over,
    ballInOver: txResult.created.ballInOver,
    batter: txResult.created.batter,
    bowler: txResult.created.bowler,
    runs: txResult.created.runs,
    extras: txResult.created.extras,
    extraType: txResult.created.extraType as ExtraType,
    isLegal: txResult.created.isLegal,
    isWicket: txResult.created.isWicket,
    wicketType: txResult.created.wicketType,
    commentary: txResult.created.commentary,
    createdAt: txResult.created.createdAt.toISOString()
  };

  await matchHub.publish(matchId, {
    type: "ball",
    seq: ballDTO.seq,
    ball: ballDTO,
    scoreboard
  });

  const inningsEnded =
    txResult.inningsEnded ||
    (scoreboard.target !== null &&
      scoreboard.target !== undefined &&
      scoreboard.runs >= scoreboard.target);

  if (txResult.overCompleted || inningsEnded) {
    await scoreOverPredictions(matchId, txResult.match.innings, txResult.completedOver);
  }

  void generateBallCommentary(matchId, txResult.created.id, ballDTO, scoreboard);

  let matchEnded = false;

  if (inningsEnded) {
    void generateInningsSummary(matchId, txResult.match.innings);
    if (txResult.match.innings === 1) {
      await prisma.match.update({
        where: { id: matchId },
        data: { innings: 2 }
      });
    } else {
      matchEnded = true;
    }
  }

  return { ball: ballDTO, scoreboard, inningsEnded, matchEnded };
}

export async function startSecondInnings(matchId: string) {
  const match = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
  if (match.innings === 1) {
    await prisma.match.update({
      where: { id: matchId },
      data: { innings: 2 }
    });
    void generateInningsSummary(matchId, 1);
  }
  const scoreboard = await computeScoreboard(matchId);
  return { scoreboard };
}

export async function resetDemoMatch(matchId: string) {
  await prisma.$transaction([
    prisma.ball.deleteMany({ where: { matchId } }),
    prisma.prediction.deleteMany({ where: { matchId } }),
    prisma.match.update({
      where: { id: matchId },
      data: { innings: 1, lastSeq: 0, status: "live" }
    })
  ]);
  await redis.del(`reactions:${matchId}`).catch(() => {});
  await matchHub.publish(matchId, { type: "reset" });
}