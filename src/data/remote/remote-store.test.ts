import { afterEach, describe, expect, it, vi } from "vitest";

import type { TypingResult } from "@/data/types";

import { RemoteStore } from "./remote-store";

const result = (id: string): TypingResult => ({
  schemaVersion: 1,
  id,
  testId: `test-${id}`,
  modeKey: "time:15",
  startedAt: "2026-01-01T00:00:00.000Z",
  completedAt: "2026-01-01T00:00:15.000Z",
  durationMs: 15_000,
  config: { mode: "time", value: 15, seed: 1, wordList: "english-200", generatorVersion: 1 },
  metrics: { wpm: 80, raw: 82, accuracy: 98, consistency: 90 },
  counts: { correct: 100, incorrect: 1, extra: 0, missed: 0 },
  samples: [],
  isPersonalBest: false,
  syncState: "synced",
});
afterEach(() => vi.unstubAllGlobals());

describe("RemoteStore", () => {
  it("paginates account history and authenticates every request", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [result("one")], hasMore: true })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [result("two")], hasMore: false })));
    vi.stubGlobal("fetch", fetchMock);
    const store = new RemoteStore(async () => "access-token");

    expect((await store.listResults()).map((item) => item.id)).toEqual(["one", "two"]);
    expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/results?page=0", expect.objectContaining({
      headers: expect.objectContaining({ authorization: "Bearer access-token" }),
    }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/results?page=1", expect.any(Object));
  });

  it("does not allow the remote clear operation to erase account data", async () => {
    const store = new RemoteStore(async () => "access-token");
    await expect(store.clear()).rejects.toThrow(/never deletes synced/i);
  });
});
