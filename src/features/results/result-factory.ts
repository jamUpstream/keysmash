import type { EngineSnapshot } from "@/core/engine";
import { generatorVersion } from "@/core/generation";
import { resultModeKey, type KeystrokeEntry, type ResultDraft } from "@/data/types";

export const sessionResultKey = "keysmash.last-result";

export function createResultDraft(
  snapshot: EngineSnapshot,
  id: string,
  completedAt = new Date(),
  keystrokeLog: readonly KeystrokeEntry[] = [],
): ResultDraft {
  if (snapshot.status !== "finished") {
    throw new Error("Only finished sessions can become results.");
  }
  if (!id) throw new Error("Results require a stable id.");

  const mode = snapshot.config.mode;
  const value = mode === "time"
    ? snapshot.config.durationSeconds
    : mode === "words"
      ? snapshot.config.wordCount
      : mode === "quote"
        ? snapshot.config.quoteId.split("-")[0]
        : "free";
  const completedAtMs = completedAt.getTime();

  return {
    schemaVersion: 1,
    id,
    testId: `v${generatorVersion}:${mode}:${value}:${snapshot.config.seed}`,
    modeKey: resultModeKey(mode, value),
    startedAt: new Date(completedAtMs - snapshot.elapsedMs).toISOString(),
    completedAt: completedAt.toISOString(),
    durationMs: snapshot.elapsedMs,
    config: {
      mode,
      value,
      seed: snapshot.config.seed,
      wordList: snapshot.config.wordList ?? "english-200",
      generatorVersion,
      punctuation: snapshot.config.punctuation ?? false,
      numbers: snapshot.config.numbers ?? false,
    },
    metrics: { ...snapshot.metrics },
    counts: { ...snapshot.counts },
    samples: snapshot.samples.map((sample) => ({ ...sample })),
    keystrokeLog: keystrokeLog.map((entry) => ({ ...entry })),
    syncState: "local",
  };
}
