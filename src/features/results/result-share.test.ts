import { describe, expect, it } from "vitest";

import type { TypingResult } from "@/data/types";

import { createResultShareUrl, decodeSharedResult } from "./result-share";

const result: TypingResult = {
  schemaVersion: 1,
  id: "private-local-id",
  testId: "v1:time:15:42",
  modeKey: "time:15",
  startedAt: "2026-11-30T00:00:00.000Z",
  completedAt: "2026-11-30T00:00:15.000Z",
  durationMs: 15_000,
  config: {
    mode: "time",
    value: 15,
    seed: 42,
    wordList: "english-200",
    generatorVersion: 1,
    punctuation: true,
    numbers: false,
  },
  metrics: { wpm: 91.2, raw: 96.8, accuracy: 98.4, consistency: 87.3 },
  counts: { correct: 114, incorrect: 1, extra: 1, missed: 2 },
  samples: [{ second: 1, wpm: 80, raw: 84, rawPerSecond: 84, errors: 0 }],
  keystrokeLog: [{ type: "character", value: "a", t: 10, correct: true }],
  isPersonalBest: true,
  syncState: "synced",
  syncOwnerId: "private-user-id",
};

describe("shared result links", () => {
  it("round-trips visible score data without private or keystroke fields", () => {
    const shareUrl = createResultShareUrl(result, "https://type.keysmash.test");
    const url = new URL(shareUrl);
    const shared = decodeSharedResult(url.pathname.split("/").at(-1) ?? "");

    expect(url.origin).toBe("https://type.keysmash.test");
    expect(url.pathname).toMatch(/^\/share\//);
    expect(shareUrl.length).toBeLessThan(1_000);
    expect(shared?.metrics).toEqual(result.metrics);
    expect(shared?.config).toMatchObject(result.config);
    expect(shared?.counts).toEqual(result.counts);
    expect(shared?.samples).toEqual([]);
    expect(shared?.keystrokeLog).toBeUndefined();
    expect(shared?.syncOwnerId).toBeUndefined();
    expect(shared?.isPersonalBest).toBe(true);
  });

  it("rejects malformed share data", () => {
    expect(decodeSharedResult("not-a-result")).toBeUndefined();
    expect(decodeSharedResult("a".repeat(2_001))).toBeUndefined();
  });
});
