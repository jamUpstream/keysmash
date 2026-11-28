import { describe, expect, it, vi } from "vitest";

import { createTypingEngine } from "./engine";
import type { TypingConfig, TypingEngine } from "./types";

const behavior = {
  freedomMode: false,
  confidenceMode: false,
  stopOnError: "off" as const,
};

function wordsConfig(wordCount: number): TypingConfig {
  return { mode: "words", wordCount, seed: 7, ...behavior };
}

function typeText(
  engine: TypingEngine,
  text: string,
  startAt = 0,
  step = 50,
) {
  Array.from(text).forEach((value, index) => {
    engine.dispatch({ type: "character", value, at: startAt + index * step });
  });
}

describe("typing engine", () => {
  it("moves from idle to running and finishes the last word", () => {
    const engine = createTypingEngine({
      config: wordsConfig(2),
      targetWords: ["cat", "dog"],
    });

    expect(engine.getSnapshot().status).toBe("idle");
    typeText(engine, "cat");
    expect(engine.getSnapshot().status).toBe("running");
    engine.dispatch({ type: "space", at: 200 });
    typeText(engine, "dog", 300);

    const result = engine.getSnapshot();
    expect(result.status).toBe("finished");
    expect(result.currentWordIndex).toBe(1);
    expect(result.words.map((word) => word.status)).toEqual([
      "correct",
      "correct",
    ]);
    expect(result.counts).toEqual({
      correct: 6,
      incorrect: 0,
      extra: 0,
      missed: 0,
    });
  });

  it("classifies wrong and extra characters independently", () => {
    const engine = createTypingEngine({
      config: { mode: "time", durationSeconds: 1, seed: 2, ...behavior },
      targetWords: ["cat"],
    });
    typeText(engine, "cxtz", 0, 100);
    engine.dispatch({ type: "tick", at: 1_000 });

    expect(engine.getSnapshot().words[0].characters.map((item) => item.status)).toEqual([
      "correct",
      "incorrect",
      "correct",
      "extra",
    ]);
    expect(engine.getSnapshot().counts).toEqual({
      correct: 2,
      incorrect: 1,
      extra: 1,
      missed: 0,
    });
  });

  it("locks a committed correct word when freedom mode is off", () => {
    const engine = createTypingEngine({
      config: wordsConfig(2),
      targetWords: ["hi", "all"],
    });
    typeText(engine, "hi");
    engine.dispatch({ type: "space", at: 150 });
    engine.dispatch({ type: "backspace", at: 200 });

    expect(engine.getSnapshot().currentWordIndex).toBe(1);
    expect(engine.getSnapshot().currentInput).toBe("");
  });

  it("reopens an incorrect word but only reopens a correct word in freedom mode", () => {
    const strict = createTypingEngine({
      config: wordsConfig(2),
      targetWords: ["hi", "all"],
    });
    typeText(strict, "ho");
    strict.dispatch({ type: "space", at: 150 });
    strict.dispatch({ type: "backspace", at: 200 });
    expect(strict.getSnapshot().currentInput).toBe("ho");

    const free = createTypingEngine({
      config: { ...wordsConfig(2), freedomMode: true },
      targetWords: ["hi", "all"],
    });
    typeText(free, "hi");
    free.dispatch({ type: "space", at: 150 });
    free.dispatch({ type: "backspace", at: 200 });
    expect(free.getSnapshot().currentInput).toBe("hi");
  });

  it("deletes a character or the current word without erasing attempt counts", () => {
    const engine = createTypingEngine({
      config: wordsConfig(1),
      targetWords: ["code"],
    });
    typeText(engine, "codx");
    engine.dispatch({ type: "backspace", at: 250 });
    expect(engine.getSnapshot().currentInput).toBe("cod");
    engine.dispatch({ type: "backspace", control: true, at: 300 });
    expect(engine.getSnapshot().currentInput).toBe("");
    expect(engine.getSnapshot().metrics.accuracy).toBe(75);
  });

  it("blocks all correction in confidence mode", () => {
    const engine = createTypingEngine({
      config: { ...wordsConfig(1), confidenceMode: true },
      targetWords: ["cat"],
    });
    typeText(engine, "ca");
    engine.dispatch({ type: "backspace", control: true, at: 150 });
    expect(engine.getSnapshot().currentInput).toBe("ca");
  });

  it("supports letter and word stop-on-error behavior", () => {
    const letter = createTypingEngine({
      config: { ...wordsConfig(1), stopOnError: "letter" },
      targetWords: ["cat"],
    });
    typeText(letter, "x", 0);
    expect(letter.getSnapshot().currentInput).toBe("");
    expect(letter.getSnapshot().metrics.accuracy).toBe(0);

    const word = createTypingEngine({
      config: { ...wordsConfig(2), stopOnError: "word" },
      targetWords: ["cat", "dog"],
    });
    typeText(word, "car", 0);
    word.dispatch({ type: "space", at: 200 });
    expect(word.getSnapshot().currentWordIndex).toBe(0);
    expect(word.getSnapshot().currentInput).toBe("car");
  });

  it("captures one-second samples and ends time mode at the exact boundary", () => {
    const engine = createTypingEngine({
      config: { mode: "time", durationSeconds: 2, seed: 2, ...behavior },
      targetWords: ["aaaa"],
    });
    typeText(engine, "aa", 0, 500);
    engine.dispatch({ type: "tick", at: 1_000 });
    engine.dispatch({ type: "character", value: "x", at: 1_500 });
    engine.dispatch({ type: "tick", at: 2_100 });

    const result = engine.getSnapshot();
    expect(result.status).toBe("finished");
    expect(result.elapsedMs).toBe(2_000);
    expect(result.samples.map((sample) => sample.rawPerSecond)).toEqual([24, 12]);
    expect(result.samples.map((sample) => sample.errors)).toEqual([0, 1]);
  });

  it("pauses without counting stopped time and resumes from the same input", () => {
    const engine = createTypingEngine({
      config: { mode: "time", durationSeconds: 2, seed: 2, ...behavior },
      targetWords: ["aaaa"],
    });
    engine.dispatch({ type: "character", value: "a", at: 0 });
    engine.dispatch({ type: "pause", at: 500 });

    expect(engine.getSnapshot().status).toBe("paused");
    expect(engine.getSnapshot().elapsedMs).toBe(500);
    engine.dispatch({ type: "character", value: "x", at: 5_000 });
    expect(engine.getSnapshot().currentInput).toBe("a");
    expect(engine.getSnapshot().elapsedMs).toBe(500);

    engine.dispatch({ type: "resume", at: 5_500 });
    engine.dispatch({ type: "character", value: "a", at: 5_500 });
    engine.dispatch({ type: "tick", at: 7_000 });

    expect(engine.getSnapshot().status).toBe("finished");
    expect(engine.getSnapshot().elapsedMs).toBe(2_000);
    expect(engine.getSnapshot().currentInput).toBe("aa");
  });

  it("does not mark an untouched next word as missed in time mode", () => {
    const engine = createTypingEngine({
      config: { mode: "time", durationSeconds: 1, seed: 2, ...behavior },
      targetWords: ["go", "next"],
    });
    typeText(engine, "go", 0, 100);
    engine.dispatch({ type: "space", at: 200 });
    engine.dispatch({ type: "tick", at: 1_000 });
    expect(engine.getSnapshot().counts.missed).toBe(0);
  });

  it("counts unfinished quote text as missed on explicit finish", () => {
    const engine = createTypingEngine({
      config: { mode: "quote", quoteId: "test", seed: 4, ...behavior },
      targetWords: ["calm", "hands"],
    });
    typeText(engine, "cal", 0, 100);
    engine.dispatch({ type: "finish", at: 1_000 });

    expect(engine.getSnapshot().status).toBe("finished");
    expect(engine.getSnapshot().counts).toEqual({
      correct: 3,
      incorrect: 0,
      extra: 0,
      missed: 6,
    });
  });

  it("finishes a quote when its final character is correct", () => {
    const engine = createTypingEngine({
      config: { mode: "quote", quoteId: "tiny", seed: 4, ...behavior },
      targetWords: ["be", "calm"],
    });
    typeText(engine, "be");
    engine.dispatch({ type: "space", at: 150 });
    typeText(engine, "calm", 200);
    expect(engine.getSnapshot().status).toBe("finished");
    expect(engine.getSnapshot().counts.missed).toBe(0);
  });

  it("keeps zen target-free until explicitly finished", () => {
    const engine = createTypingEngine({
      config: { mode: "zen", seed: 9, ...behavior },
    });
    typeText(engine, "hi");
    engine.dispatch({ type: "space", at: 150 });
    typeText(engine, "all", 200);
    expect(engine.getSnapshot().status).toBe("running");
    engine.dispatch({ type: "finish", at: 1_000 });

    expect(engine.getSnapshot().status).toBe("finished");
    expect(engine.getSnapshot().counts.correct).toBe(5);
    expect(engine.getSnapshot().counts.missed).toBe(0);
  });

  it("freezes finished input and restarts with the same target", () => {
    const engine = createTypingEngine({
      config: wordsConfig(1),
      targetWords: ["go"],
    });
    const listener = vi.fn();
    engine.subscribe(listener);
    typeText(engine, "go");
    const finished = engine.getSnapshot();
    expect(listener).toHaveBeenCalledTimes(2);

    expect(
      engine.dispatch({ type: "character", value: "x", at: 200 }),
    ).toBe(finished);
    engine.dispatch({ type: "restart", at: 300 });
    expect(engine.getSnapshot().status).toBe("idle");
    expect(engine.getSnapshot().targetWords).toEqual(["go"]);
    expect(engine.getSnapshot().metrics.raw).toBe(0);
  });

  it("reuses untouched word snapshots on the hot path", () => {
    const targets = Array.from({ length: 20 }, (_, index) => `word${index}`);
    const engine = createTypingEngine({
      config: wordsConfig(targets.length),
      targetWords: targets,
    });
    const pendingWord = engine.getSnapshot().words[15];
    engine.dispatch({ type: "character", value: "w", at: 0 });
    expect(engine.getSnapshot().words[15]).toBe(pendingWord);
  });

  it("rejects invalid targets and non-monotonic timestamps", () => {
    expect(() =>
      createTypingEngine({ config: wordsConfig(2), targetWords: ["one"] }),
    ).toThrow(/one target/i);

    const engine = createTypingEngine({
      config: wordsConfig(1),
      targetWords: ["ok"],
    });
    engine.dispatch({ type: "character", value: "o", at: 10 });
    expect(() =>
      engine.dispatch({ type: "character", value: "k", at: 9 }),
    ).toThrow(/monotonic/i);
  });

  it("bounds custom time and word tests", () => {
    expect(() =>
      createTypingEngine({
        config: { mode: "time", durationSeconds: 301, seed: 1, ...behavior },
        targetWords: ["go"],
      }),
    ).toThrow(/1 to 300/i);
    expect(() =>
      createTypingEngine({
        config: wordsConfig(1_001),
        targetWords: Array.from({ length: 1_001 }, () => "go"),
      }),
    ).toThrow(/1 to 1000/i);
  });
});
