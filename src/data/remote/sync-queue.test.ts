import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it } from "vitest";

import type { TypingResult } from "@/data/types";

import {
  clearSyncQueue,
  enqueueResult,
  failQueueEntry,
  getDueQueue,
  isGuestImportCandidate,
  retryDelay,
} from "./sync-queue";

const accountA = "00000000-0000-4000-8000-00000000000a";
const accountB = "00000000-0000-4000-8000-00000000000b";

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
    await enqueueResult(result, accountA, 1_000);
    await enqueueResult(result, accountA, 1_000);
    expect(await getDueQueue(accountA, 999)).toEqual([]);
    expect(await getDueQueue(accountA, 1_000)).toHaveLength(1);
  });

  it("backs off failed entries without dropping the result", async () => {
    await enqueueResult(result, accountA, 1_000);
    const [entry] = await getDueQueue(accountA, 1_000);
    expect(entry).toBeDefined();
    await failQueueEntry(entry!, 1_000);
    expect(await getDueQueue(accountA, 1_000 + retryDelay(1) - 1)).toEqual([]);
    expect(await getDueQueue(accountA, 1_000 + retryDelay(1))).toHaveLength(1);
    expect(retryDelay(99)).toBe(60 * 60_000);
  });

  it("never exposes one account's queued score to another account", async () => {
    await enqueueResult(result, accountA, 1_000);

    expect(await getDueQueue(accountB, 1_000)).toEqual([]);
    expect((await getDueQueue(accountA, 1_000))[0]?.ownerUserId).toBe(accountA);
    await expect(enqueueResult(result, accountB, 1_000)).rejects.toThrow(
      /cannot be reassigned/i,
    );
  });

  it("only offers unsynced guest results for first-login import", () => {
    expect(isGuestImportCandidate(result)).toBe(true);
    expect(isGuestImportCandidate({ ...result, syncState: "queued" })).toBe(false);
    expect(isGuestImportCandidate({ ...result, syncOwnerId: accountA })).toBe(false);
  });
});
