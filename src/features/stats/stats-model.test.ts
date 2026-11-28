import { describe, expect, it } from "vitest";

import type { TypingResult } from "@/data/types";

import {
  buildActivityDays,
  filterAndSortHistory,
  getPersonalBests,
  summarizeResults,
} from "./stats-model";

function result(id: string, mode: TypingResult["config"]["mode"], wpm: number, completedAt: string): TypingResult {
  return {
    schemaVersion: 1,
    id,
    testId: id,
    modeKey: `${mode}:${mode === "time" ? 30 : 25}`,
    startedAt: completedAt,
    completedAt,
    durationMs: 30_000,
    config: { mode, value: mode === "time" ? 30 : 25, seed: 1, wordList: "english-200", generatorVersion: 1 },
    metrics: { wpm, raw: wpm + 4, accuracy: 96, consistency: 88 },
    counts: { correct: 100, incorrect: 2, extra: 1, missed: 0 },
    samples: [],
    isPersonalBest: false,
    syncState: "local",
  };
}

describe("stats model", () => {
  const results = [
    result("a", "time", 60, "2026-11-25T10:00:00.000Z"),
    result("b", "time", 80, "2026-11-26T10:00:00.000Z"),
    result("c", "words", 70, "2026-11-26T12:00:00.000Z"),
  ];

  it("derives personal bests and summary totals", () => {
    expect(getPersonalBests(results).get("time:30")?.id).toBe("b");
    expect(summarizeResults(results, 7)).toMatchObject({
      completedTests: 3,
      startedTests: 7,
      totalDurationMs: 90_000,
      averageWpm: 70,
      lastTenAverageWpm: 70,
    });
  });

  it("filters and sorts history", () => {
    expect(filterAndSortHistory(results, "time", "wpm", "descending").map(({ id }) => id)).toEqual(["b", "a"]);
    expect(filterAndSortHistory(results, "all", "completedAt", "ascending").map(({ id }) => id)).toEqual(["a", "b", "c"]);
  });

  it("builds a 53-week heatmap with daily counts", () => {
    const days = buildActivityDays(results, new Date(2026, 10, 28));
    expect(days).toHaveLength(371);
    expect(days.find(({ key }) => key === "2026-11-26")?.count).toBe(2);
    expect(days.find(({ key }) => key === "2026-11-26")?.level).toBe(2);
  });
});
