import type { EngineSnapshot } from "@/core/engine";
import { generatorVersion } from "@/core/generation";
import {
  resultModeKey,
  type KeystrokeEntry,
  type ResultDraft,
  type TypingResult,
} from "@/data/types";

export const sessionResultKey = "keysmash.last-result";

const rejectionLabels: Record<string, string> = {
  duration_out_of_range: "duration was outside the accepted range",
  speed_cap_exceeded: "speed exceeded the leaderboard cap",
  wpm_exceeds_raw: "WPM exceeded raw speed",
  impossible_accuracy: "accuracy did not match the character counts",
  invalid_keystroke_log: "keystroke data was invalid",
  insufficient_timing_data: "there was not enough timing data",
  timing_variance_too_low: "keystroke timing looked automated",
  non_monotonic_timing: "keystroke timing was out of order",
  metric_mismatch: "score metrics did not match the keystroke data",
  sample_mismatch: "chart samples did not match the final score",
};

export function resultStorageMessage(result: TypingResult, signedIn: boolean) {
  if (!signedIn) {
    return {
      title: "Saved on this device only.",
      detail: "Clearing browser data removes guest history.",
    };
  }
  if (result.syncState === "queued") {
    return {
      title: "Queued for sync.",
      detail: "It will retry automatically when you are online.",
    };
  }
  if (result.syncState === "rejected") {
    const reason = result.syncReason
      ? rejectionLabels[result.syncReason] ?? result.syncReason.replaceAll("_", " ")
      : "it did not pass score checks";
    return {
      title: "Synced and saved locally.",
      detail: `Leaderboard submission was rejected: ${reason}.`,
    };
  }
  if (result.syncState === "synced") {
    return {
      title: "Synced and saved locally.",
      detail: "Logout keeps this local copy.",
    };
  }
  return {
    title: "Saved locally.",
    detail: "Waiting to queue this result for sync.",
  };
}

export function resultShareText(result: TypingResult) {
  const mode = result.config.mode === "time"
    ? `${result.config.value}s time test`
    : result.config.mode === "words"
      ? `${result.config.value} word test`
      : result.config.mode === "quote"
        ? `${result.config.value} quote`
        : "zen test";
  return `I smashed ${Math.round(result.metrics.wpm)} WPM with ${result.metrics.accuracy.toFixed(1)}% accuracy on KEYSMASH.\n${mode} • ${result.metrics.consistency.toFixed(1)}% consistency`;
}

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
  const durationMs = Math.max(1, Math.round(snapshot.elapsedMs));

  return {
    schemaVersion: 1,
    id,
    testId: `v${generatorVersion}:${mode}:${value}:${snapshot.config.seed}`,
    modeKey: resultModeKey(mode, value),
    startedAt: new Date(completedAtMs - durationMs).toISOString(),
    completedAt: completedAt.toISOString(),
    durationMs,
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
