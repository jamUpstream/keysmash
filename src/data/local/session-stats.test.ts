import { describe, expect, it } from "vitest";

import {
  clearTestsStarted,
  readTestsStarted,
  recordTestStarted,
  testsStartedStorageKey,
} from "./session-stats";

function memoryStorage(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set(testsStartedStorageKey, initial);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
}

describe("local session stats", () => {
  it("counts started tests and clears the count", () => {
    const storage = memoryStorage();
    expect(recordTestStarted(storage)).toBe(1);
    expect(recordTestStarted(storage)).toBe(2);
    expect(readTestsStarted(storage)).toBe(2);
    clearTestsStarted(storage);
    expect(readTestsStarted(storage)).toBe(0);
  });

  it("ignores corrupt stored values", () => {
    expect(readTestsStarted(memoryStorage("not-a-number"))).toBe(0);
    expect(readTestsStarted(memoryStorage("-3"))).toBe(0);
  });
});
