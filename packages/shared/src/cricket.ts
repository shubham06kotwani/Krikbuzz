import type { PredictionBucket } from "./types.js";

const BUCKETS: PredictionBucket[] = ["0-5", "6-10", "11+"];

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const remainder = legalBalls % 6;
  return `${completed}.${remainder}`;
}

export function calcRunRate(totalRuns: number, legalBalls: number): number {
  if (legalBalls === 0) {
    return 0;
  }
  const oversBowled = legalBalls / 6;
  return Number((totalRuns / oversBowled).toFixed(2));
}

export function bucketForRuns(overRuns: number): PredictionBucket {
  if (overRuns <= 5) {
    return "0-5";
  }
  if (overRuns <= 10) {
    return "6-10";
  }
  return "11+";
}

export function scorePrediction(predicted: PredictionBucket, actualRuns: number): number {
  const actualBucket = bucketForRuns(actualRuns);
  const predictedIndex = BUCKETS.indexOf(predicted);
  const actualIndex = BUCKETS.indexOf(actualBucket);
  const distance = Math.abs(predictedIndex - actualIndex);

  if (distance === 0) {
    return 10;
  }
  if (distance === 1) {
    return 3;
  }
  return 0;
}