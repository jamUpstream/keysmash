import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it } from "vitest";

import type { TypingResult } from "@/data/types";

import {
  clearSyncQueue,
  enqueueResult,
  failQueueEntry,
  getDueQueue,
  retryDelay,
} from "./sync-queue";

const result: TypingResult = {
  schemaVersion: 1,
  id: "00000000-0000-4000-8000-000000000001",
  testId: "v1:time:15:42",
  modeKey: "time:15",
  startedAt: "2026-01-01T00:00:00.000Z",
  completedAt: "2026-01-01T00:00:15.000Z",
  durationMs: 15_000,
  config: { mode: "time", value: 15, seed: 42, wordList: "english-200", generatorVersion: 1 },
  metrics: { wpm: 80, raw: 84, accuracy: 98, consistency: 90 },
  counts: { correct: 100, incorrect: 1, extra: 0, missed: 0 },
  samples: [],
  keystrokeLog: [],
  isPersonalBest: true,
  syncState: "local",
};

beforeEach(async () => clearSyncQueue());

describe("offline sync queue", () => {
  it("deduplicates by result id and exposes only due entries", async () => {
    await enqueueResult(result, 1_000);
    await enqueueResult(result, 1_000);
    expect(await getDueQueue(999)).toEqual([]);
    expect(await getDueQueue(1_000)).toHaveLength(1);
  });

  it("backs off failed entries without dropping the result", async () => {
    await enqueueResult(result, 1_000);
    const [entry] = await getDueQueue(1_000);
    expect(entry).toBeDefined();
    await failQueueEntry(entry!, 1_000);
    expect(await getDueQueue(1_000 + retryDelay(1) - 1)).toEqual([]);
    expect(await getDueQueue(1_000 + retryDelay(1))).toHaveLength(1);
    expect(retryDelay(99)).toBe(60 * 60_000);
  });
});
