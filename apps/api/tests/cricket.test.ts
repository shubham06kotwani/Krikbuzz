import { describe, expect, it } from "vitest";
import {
  bucketForRuns,
  calcRunRate,
  formatOvers,
  scorePrediction
} from "@krikbuzz/shared";

describe("formatOvers", () => {
  it("formats zero legal balls", () => {
    expect(formatOvers(0)).toBe("0.0");
  });

  it("formats partial overs correctly", () => {
    expect(formatOvers(1)).toBe("0.1");
    expect(formatOvers(5)).toBe("0.5");
    expect(formatOvers(14)).toBe("2.2");
  });

  it("formats completed overs cleanly", () => {
    expect(formatOvers(6)).toBe("1.0");
    expect(formatOvers(120)).toBe("20.0");
  });
});

describe("calcRunRate", () => {
  it("returns 0 when no legal balls have been bowled", () => {
    expect(calcRunRate(5, 0)).toBe(0);
  });

  it("calculates run rate to 2 decimal places", () => {
    expect(calcRunRate(12, 6)).toBe(12);
    expect(calcRunRate(35, 24)).toBe(8.75);
    expect(calcRunRate(10, 7)).toBe(8.57);
  });
});

describe("bucketForRuns", () => {
  it("maps runs into 0-5, 6-10, and 11+", () => {
    expect(bucketForRuns(0)).toBe("0-5");
    expect(bucketForRuns(5)).toBe("0-5");
    expect(bucketForRuns(6)).toBe("6-10");
    expect(bucketForRuns(10)).toBe("6-10");
    expect(bucketForRuns(11)).toBe("11+");
    expect(bucketForRuns(24)).toBe("11+");
  });
});

describe("scorePrediction", () => {
  it("awards 10 points for exact bucket", () => {
    expect(scorePrediction("0-5", 4)).toBe(10);
    expect(scorePrediction("6-10", 8)).toBe(10);
    expect(scorePrediction("11+", 15)).toBe(10);
  });

  it("awards 3 points for adjacent bucket", () => {
    expect(scorePrediction("0-5", 7)).toBe(3);
    expect(scorePrediction("6-10", 3)).toBe(3);
    expect(scorePrediction("6-10", 12)).toBe(3);
    expect(scorePrediction("11+", 9)).toBe(3);
  });

  it("awards 0 points when two buckets away", () => {
    expect(scorePrediction("0-5", 11)).toBe(0);
    expect(scorePrediction("11+", 2)).toBe(0);
  });
});