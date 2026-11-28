import type {
  CharacterCounts,
  SecondSample,
  TypingMetrics,
} from "@/core/engine";

export type ResultMode = "time" | "words";

export interface ResultConfig {
  mode: ResultMode;
  value: number;
  seed: number;
  wordList: "english-200";
  generatorVersion: number;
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
  isPersonalBest: boolean;
  syncState: "local";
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
  const validMode = config.mode === "time" || config.mode === "words";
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
    typeof config.value === "number" &&
    typeof config.seed === "number" &&
    config.wordList === "english-200" &&
    typeof config.generatorVersion === "number" &&
    hasFiniteNumbers(value.metrics, ["wpm", "raw", "accuracy", "consistency"]) &&
    hasFiniteNumbers(value.counts, ["correct", "incorrect", "extra", "missed"]) &&
    validSamples &&
    typeof value.isPersonalBest === "boolean" &&
    value.syncState === "local"
  );
}

export function resultModeKey(mode: ResultMode, value: number) {
  return `${mode}:${value}`;
}
