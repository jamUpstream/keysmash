import { describe, expect, it } from "vitest";

import { createTypingEngine } from "@/core/engine";

import { resultCardFileName } from "./result-card";
import { createResultDraft, resultShareText, resultStorageMessage } from "./result-factory";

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

  it("normalizes sub-millisecond engine timing for the remote integer contract", () => {
    const engine = createTypingEngine({
      config: {
        mode: "words",
        wordCount: 1,
        seed: 78,
        freedomMode: false,
        confidenceMode: false,
        stopOnError: "off",
      },
      targetWords: ["go"],
    });
    engine.dispatch({ type: "character", value: "g", at: 100.2 });
    engine.dispatch({ type: "character", value: "o", at: 1_200.7 });

    const result = createResultDraft(
      engine.getSnapshot(),
      "fractional-duration",
      new Date("2026-01-02T00:00:00.000Z"),
    );

    expect(result.durationMs).toBe(1_101);
    expect(result.startedAt).toBe("2026-01-01T23:59:58.899Z");
  });

  it("stores quote and zen mode identities for repeatable results", () => {
    const quote = createTypingEngine({
      config: {
        mode: "quote",
        quoteId: "short-09",
        seed: 9,
        freedomMode: false,
        confidenceMode: false,
        stopOnError: "off",
      },
      targetWords: ["go"],
    });
    quote.dispatch({ type: "character", value: "g", at: 100 });
    quote.dispatch({ type: "character", value: "o", at: 200 });
    expect(createResultDraft(quote.getSnapshot(), "quote-result").config.value).toBe("short");

    const zen = createTypingEngine({
      config: {
        mode: "zen",
        seed: 10,
        freedomMode: false,
        confidenceMode: false,
        stopOnError: "off",
      },
    });
    zen.dispatch({ type: "character", value: "z", at: 100 });
    zen.dispatch({ type: "finish", at: 300 });
    expect(createResultDraft(zen.getSnapshot(), "zen-result").config.value).toBe("free");
  });

  it("reports queued and rejected sync states truthfully", () => {
    const queued = {
      ...createResultDraft(
        (() => {
          const engine = createTypingEngine({
            config: {
              mode: "zen",
              seed: 11,
              freedomMode: false,
              confidenceMode: false,
              stopOnError: "off",
            },
          });
          engine.dispatch({ type: "character", value: "a", at: 100 });
          engine.dispatch({ type: "finish", at: 200 });
          return engine.getSnapshot();
        })(),
        "sync-message",
      ),
      isPersonalBest: true,
      syncState: "queued" as const,
    };
    expect(resultStorageMessage(queued, true).title).toBe("Queued for sync.");
    expect(resultStorageMessage({
      ...queued,
      syncState: "rejected",
      syncReason: "metric_mismatch",
    }, true).detail).toContain("metrics did not match");
    expect(resultStorageMessage(queued, false).title).toBe("Saved on this device only.");
  });

  it("formats a compact result for native share and clipboard fallback", () => {
    const engine = createTypingEngine({
      config: {
        mode: "words",
        wordCount: 1,
        seed: 12,
        freedomMode: false,
        confidenceMode: false,
        stopOnError: "off",
      },
      targetWords: ["go"],
    });
    engine.dispatch({ type: "character", value: "g", at: 100 });
    engine.dispatch({ type: "character", value: "o", at: 600 });
    const draft = createResultDraft(engine.getSnapshot(), "share-result");

    const result = {
      ...draft,
      metrics: { ...draft.metrics, wpm: 72.4, accuracy: 98.6, consistency: 91.25 },
      isPersonalBest: true,
    };
    expect(resultShareText(result)).toBe("I smashed 72 WPM with 98.6% accuracy on KEYSMASH.\n1 word test • 91.3% consistency");
    expect(resultCardFileName(result)).toBe("keysmash-words-72wpm.png");
  });
});
