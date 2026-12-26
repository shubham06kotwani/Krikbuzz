import { prisma } from "../plugins/prisma.js";
import { recordBall, resetDemoMatch, type BallInput } from "./matchEngine.js";

const BATTERS = [
  "R. Sharma",
  "I. Kishan",
  "S. Yadav",
  "T. Varma",
  "H. Pandya",
  "T. David",
  "R. Jadeja",
  "S. Samson",
  "V. Kohli",
  "S. Gill",
  "K. Rahul"
];

const BOWLERS = [
  "J. Bumrah",
  "M. Siraj",
  "A. Singh",
  "K. Yadav",
  "R. Ashwin",
  "Y. Chahal"
];

const WICKET_TYPES = ["caught", "bowled", "lbw", "run out"];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export type SimulateOutcome =
  | "0"
  | "1"
  | "2"
  | "4"
  | "6"
  | "wicket"
  | "wide"
  | "no_ball";

export function generateBallForOutcome(outcome: SimulateOutcome): BallInput {
  const batter = pick(BATTERS);
  const bowler = pick(BOWLERS);

  if (outcome === "wide") {
    return { batter, bowler, runs: 0, extras: 1, extraType: "wide", isWicket: false };
  }
  if (outcome === "no_ball") {
    return { batter, bowler, runs: 1, extras: 1, extraType: "no_ball", isWicket: false };
  }
  if (outcome === "wicket") {
    return {
      batter,
      bowler,
      runs: 0,
      extras: 0,
      extraType: null,
      isWicket: true,
      wicketType: pick(WICKET_TYPES)
    };
  }
  return { batter, bowler, runs: Number(outcome), isWicket: false };
}

export function generateRandomBall(): BallInput {
  const roll = Math.random();
  const batter = pick(BATTERS);
  const bowler = pick(BOWLERS);

  if (roll < 0.05) {
    return {
      batter,
      bowler,
      runs: 0,
      extras: 1,
      extraType: "wide",
      isWicket: false
    };
  }
  if (roll < 0.08) {
    return {
      batter,
      bowler,
      runs: Math.random() < 0.5 ? 0 : 1,
      extras: 1,
      extraType: "no_ball",
      isWicket: false
    };
  }
  if (roll < 0.14) {
    return {
      batter,
      bowler,
      runs: 0,
      extras: 0,
      extraType: null,
      isWicket: true,
      wicketType: pick(WICKET_TYPES)
    };
  }
  if (roll < 0.42) {
    return { batter, bowler, runs: 0, isWicket: false };
  }
  if (roll < 0.72) {
    return { batter, bowler, runs: 1, isWicket: false };
  }
  if (roll < 0.84) {
    return { batter, bowler, runs: 2, isWicket: false };
  }
  if (roll < 0.94) {
    return { batter, bowler, runs: 4, isWicket: false };
  }
  return { batter, bowler, runs: 6, isWicket: false };
}

export function startDemoSimulator(matchId = "demo", intervalMs = 3000) {
  let busy = false;
  let tick = 0;

  const timer = setInterval(async () => {
    if (busy) {
      return;
    }
    busy = true;
    tick += 1;

    try {
      const liveMatches = await prisma.match.findMany({
        where: { status: "live" },
        select: { id: true }
      });

      // Always tick the primary demo match every interval; tick secondary matches every 2nd tick
      const targets = liveMatches.filter(
        (m) => m.id === matchId || tick % 2 === 0
      );

      for (const target of targets) {
        const result = await recordBall(target.id, generateRandomBall());
        if (result.matchEnded) {
          if (target.id === matchId) {
            await new Promise((resolve) => setTimeout(resolve, 4000));
          }
          await resetDemoMatch(target.id);
        }
      }
    } catch (error) {
      console.error("Simulator tick failed:", error);
    } finally {
      busy = false;
    }
  }, intervalMs);

  return () => clearInterval(timer);
}