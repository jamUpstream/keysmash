import type {
  CharacterCounts,
  SecondSample,
  TypingMetrics,
} from "@/core/engine";

export type ResultMode = "time" | "words" | "quote" | "zen";

export interface ResultConfig {
  mode: ResultMode;
  value: number | string;
  seed: number;
  wordList: "english-200" | "english-1k" | "code";
  generatorVersion: number;
  punctuation?: boolean;
  numbers?: boolean;
}

export type SyncState = "local" | "queued" | "synced" | "rejected";

export interface KeystrokeEntry {
  type: "character" | "space" | "backspace";
  t: number;
  value?: string;
  control?: boolean;
  correct?: boolean;
}

export interface TypingResult {
  schemaVersion: 1;
  id: string;
  testId: string;
  modeKey: string;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  config: ResultConfig;
  metrics: TypingMetrics;
  counts: CharacterCounts;
  samples: readonly SecondSample[];
  keystrokeLog?: readonly KeystrokeEntry[];
  isPersonalBest: boolean;
  syncState: SyncState;
  syncReason?: string;
  syncOwnerId?: string;
}

export type ResultDraft = Omit<TypingResult, "isPersonalBest">;

export interface ImportSummary {
  imported: number;
  skipped: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasFiniteNumbers(value: unknown, keys: readonly string[]) {
  return (
    isRecord(value) &&
    keys.every((key) => typeof value[key] === "number" && Number.isFinite(value[key]))
  );
}

export function isTypingResult(value: unknown): value is TypingResult {
  if (!isRecord(value) || !isRecord(value.config)) return false;
  const config = value.config;
  const validMode =
    config.mode === "time" ||
    config.mode === "words" ||
    config.mode === "quote" ||
    config.mode === "zen";
  const validValue =
    (typeof config.value === "number" && Number.isFinite(config.value)) ||
    typeof config.value === "string";
  const validWordList =
    config.wordList === "english-200" ||
    config.wordList === "english-1k" ||
    config.wordList === "code";
  const validSamples =
    Array.isArray(value.samples) &&
    value.samples.every((sample) =>
      hasFiniteNumbers(sample, ["second", "wpm", "raw", "rawPerSecond", "errors"]),
    );

  return (
    value.schemaVersion === 1 &&
    typeof value.id === "string" &&
    typeof value.testId === "string" &&
    typeof value.modeKey === "string" &&
    typeof value.startedAt === "string" &&
    typeof value.completedAt === "string" &&
    typeof value.durationMs === "number" &&
    Number.isFinite(value.durationMs) &&
    validMode &&
    validValue &&
    typeof config.seed === "number" &&
    validWordList &&
    typeof config.generatorVersion === "number" &&
    (config.punctuation === undefined || typeof config.punctuation === "boolean") &&
    (config.numbers === undefined || typeof config.numbers === "boolean") &&
    hasFiniteNumbers(value.metrics, ["wpm", "raw", "accuracy", "consistency"]) &&
    hasFiniteNumbers(value.counts, ["correct", "incorrect", "extra", "missed"]) &&
    validSamples &&
    (value.keystrokeLog === undefined ||
      (Array.isArray(value.keystrokeLog) &&
        value.keystrokeLog.every((entry) =>
          isRecord(entry) &&
          (entry.type === "character" || entry.type === "space" || entry.type === "backspace") &&
          typeof entry.t === "number" &&
          Number.isFinite(entry.t) &&
          entry.t >= 0 &&
          (entry.value === undefined || typeof entry.value === "string") &&
          (entry.control === undefined || typeof entry.control === "boolean") &&
          (entry.correct === undefined || typeof entry.correct === "boolean"),
        ))) &&
    typeof value.isPersonalBest === "boolean" &&
    (value.syncState === "local" ||
      value.syncState === "queued" ||
      value.syncState === "synced" ||
      value.syncState === "rejected") &&
    (value.syncReason === undefined || typeof value.syncReason === "string") &&
    (value.syncOwnerId === undefined || typeof value.syncOwnerId === "string")
  );
}

export function resultModeKey(mode: ResultMode, value: number | string) {
  return `${mode}:${value}`;
}
