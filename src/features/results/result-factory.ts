import type { EngineSnapshot } from "@/core/engine";
import { generatorVersion } from "@/core/generation";
import { resultModeKey, type ResultDraft } from "@/data/types";

export const sessionResultKey = "keysmash.last-result";

export function createResultDraft(
  snapshot: EngineSnapshot,
  id: string,
  completedAt = new Date(),
): ResultDraft {
  if (snapshot.status !== "finished") {
    throw new Error("Only finished sessions can become results.");
  }
  if (snapshot.config.mode !== "time" && snapshot.config.mode !== "words") {
    throw new Error("This milestone stores time and words results only.");
  }
  if (!id) throw new Error("Results require a stable id.");

  const mode = snapshot.config.mode;
  const value =
    mode === "time" ? snapshot.config.durationSeconds : snapshot.config.wordCount;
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
      wordList: "english-200",
      generatorVersion,
    },
    metrics: { ...snapshot.metrics },
    counts: { ...snapshot.counts },
    samples: snapshot.samples.map((sample) => ({ ...sample })),
    syncState: "local",
  };
}
