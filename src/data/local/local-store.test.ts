import "fake-indexeddb/auto";

import { afterAll, beforeEach, describe, expect, it } from "vitest";

import type { ResultDraft, TypingResult } from "../types";
import { LocalStore } from "./local-store";

const store = new LocalStore("keysmash-local-store-test");

function draft(
  id: string,
  wpm: number,
  completedAt: string,
  mode: "time" | "words" = "time",
  value = 30,
): ResultDraft {
  return {
    schemaVersion: 1,
    id,
    testId: `${mode}-${value}-${id}`,
    modeKey: `${mode}:${value}`,
    startedAt: "2026-01-01T00:00:00.000Z",
    completedAt,
    durationMs: 30_000,
    config: {
      mode,
      value,
      seed: 42,
      wordList: "english-200",
      generatorVersion: 1,
    },
    metrics: { wpm, raw: wpm + 4, accuracy: 97, consistency: 91 },
    counts: { correct: 200, incorrect: 2, extra: 1, missed: 0 },
    samples: [{ second: 1, wpm, raw: wpm + 4, rawPerSecond: wpm + 4, errors: 1 }],
    syncState: "local",
  };
}

beforeEach(async () => store.clear());
afterAll(async () => store.close());

describe("LocalStore", () => {
  it("saves, reads, sorts, and clears results", async () => {
    await store.saveResult(draft("older", 70, "2026-01-01T00:00:30.000Z"));
    await store.saveResult(draft("newer", 75, "2026-01-02T00:00:30.000Z"));

    expect((await store.getResult("older"))?.metrics.wpm).toBe(70);
    expect((await store.getLatestResult())?.id).toBe("newer");
    expect((await store.listResults()).map((result) => result.id)).toEqual([
      "newer",
      "older",
    ]);

    await store.clear();
    expect(await store.listResults()).toEqual([]);
  });

  it("marks only strictly higher scores as new personal bests", async () => {
    expect(
      (await store.saveResult(draft("first", 80, "2026-01-01T00:00:30.000Z")))
        .isPersonalBest,
    ).toBe(true);
    expect(
      (await store.saveResult(draft("lower", 75, "2026-01-02T00:00:30.000Z")))
        .isPersonalBest,
    ).toBe(false);
    expect(
      (await store.saveResult(draft("higher", 90, "2026-01-03T00:00:30.000Z")))
        .isPersonalBest,
    ).toBe(true);
    expect((await store.getPersonalBest("time", 30))?.id).toBe("higher");
  });

  it("deduplicates imports by id and by test timestamp", async () => {
    const saved = await store.saveResult(
      draft("original", 88, "2026-01-01T00:00:30.000Z"),
    );
    const duplicateId = { ...saved, metrics: { ...saved.metrics, wpm: 999 } };
    const duplicateAttempt: TypingResult = {
      ...saved,
      id: "different-id",
    };
    const fresh: TypingResult = {
      ...(await store.saveResult(
        draft("fresh-source", 91, "2026-01-02T00:00:30.000Z"),
      )),
      id: "fresh-import",
      testId: "fresh-import-test",
      completedAt: "2026-01-03T00:00:30.000Z",
    };
    await store.clear();
    await store.saveResult(draft("original", 88, "2026-01-01T00:00:30.000Z"));

    expect(await store.importResults([duplicateId, duplicateAttempt, fresh])).toEqual({
      imported: 1,
      skipped: 2,
    });
    expect(await store.listResults()).toHaveLength(2);
    expect((await store.getResult("original"))?.metrics.wpm).toBe(88);
  });

  it("persists the account that owns a queued result", async () => {
    await store.saveResult(draft("owned", 82, "2026-01-04T00:00:30.000Z"));
    await store.updateSyncState("owned", "queued", undefined, "account-a");
    await store.updateSyncState("owned", "synced");

    expect(await store.getResult("owned")).toMatchObject({
      syncState: "synced",
      syncOwnerId: "account-a",
    });
  });
});
