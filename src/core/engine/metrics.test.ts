import { describe, expect, it } from "vitest";

import { calculateConsistency, calculateMetrics } from "./metrics";

describe("typing metrics", () => {
  it("matches a hand-computed one-minute fixture", () => {
    expect(
      calculateMetrics({
        durationMs: 60_000,
        correctChars: 50,
        allTypedChars: 60,
        correctKeystrokes: 45,
        totalKeystrokes: 50,
        rawPerSecond: [60, 60],
      }),
    ).toEqual({ wpm: 10, raw: 12, accuracy: 90, consistency: 100 });
  });

  it("applies the specified consistency curve", () => {
    expect(calculateConsistency([60, 120])).toBeCloseTo(66.6730252775, 8);
    expect(calculateConsistency([72])).toBe(100);
    expect(calculateConsistency([0, 0])).toBe(0);
    expect(calculateConsistency([])).toBe(0);
  });

  it("keeps empty-session metrics finite", () => {
    expect(
      calculateMetrics({
        durationMs: 0,
        correctChars: 0,
        allTypedChars: 0,
        correctKeystrokes: 0,
        totalKeystrokes: 0,
        rawPerSecond: [],
      }),
    ).toEqual({ wpm: 0, raw: 0, accuracy: 100, consistency: 0 });
  });
});
