import { describe, expect, it } from "vitest";

import { createTypingEngine } from "@/core/engine";

import { createResultDraft } from "./result-factory";

describe("createResultDraft", () => {
  it("freezes a finished engine snapshot into a versioned local result", () => {
    const engine = createTypingEngine({
      config: {
        mode: "words",
        wordCount: 1,
        seed: 77,
        freedomMode: false,
        confidenceMode: false,
        stopOnError: "off",
      },
      targetWords: ["go"],
    });
    engine.dispatch({ type: "character", value: "g", at: 1_000 });
    engine.dispatch({ type: "character", value: "o", at: 2_000 });

    const result = createResultDraft(
      engine.getSnapshot(),
      "result-1",
      new Date("2026-01-02T00:00:00.000Z"),
    );

    expect(result.testId).toBe("v1:words:1:77");
    expect(result.modeKey).toBe("words:1");
    expect(result.startedAt).toBe("2026-01-01T23:59:59.000Z");
    expect(result.completedAt).toBe("2026-01-02T00:00:00.000Z");
    expect(result.durationMs).toBe(1_000);
    expect(result.counts.correct).toBe(2);
  });

  it("rejects an unfinished session", () => {
    const engine = createTypingEngine({
      config: {
        mode: "time",
        durationSeconds: 15,
        seed: 1,
        freedomMode: false,
        confidenceMode: false,
        stopOnError: "off",
      },
      targetWords: ["wait"],
    });
    expect(() => createResultDraft(engine.getSnapshot(), "result-2")).toThrow(
      /finished/i,
    );
  });
});
