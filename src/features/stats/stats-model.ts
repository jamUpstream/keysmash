import { resultModeKey, type ResultMode, type TypingResult } from "@/data/types";

export type HistoryFilter = "all" | ResultMode;
export type HistorySortKey = "completedAt" | "test" | "wpm" | "raw" | "accuracy" | "consistency";
export type SortDirection = "ascending" | "descending";

export const personalBestModes = [
  ["time", 15], ["time", 30], ["time", 60], ["time", 120],
  ["words", 10], ["words", 25], ["words", 50], ["words", 100],
] as const satisfies readonly (readonly [ResultMode, number])[];

function average(values: readonly number[]) {
  return values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function formatTestLabel(result: TypingResult) {
  if (result.config.mode === "zen") return "zen free";
  return `${result.config.mode} ${result.config.value}`;
}

export function getPersonalBests(results: readonly TypingResult[]) {
  const bests = new Map<string, TypingResult>();
  for (const result of results) {
    const current = bests.get(result.modeKey);
    if (!current || result.metrics.wpm > current.metrics.wpm) {
      bests.set(result.modeKey, result);
    }
  }
  return bests;
}

export function summarizeResults(results: readonly TypingResult[], startedTests: number) {
  const ordered = [...results].sort((left, right) => right.completedAt.localeCompare(left.completedAt));
  const lastTen = ordered.slice(0, 10);
  return {
    completedTests: results.length,
    startedTests: Math.max(startedTests, results.length),
    totalDurationMs: results.reduce((sum, result) => sum + result.durationMs, 0),
    averageWpm: average(results.map((result) => result.metrics.wpm)),
    averageAccuracy: average(results.map((result) => result.metrics.accuracy)),
    lastTenAverageWpm: average(lastTen.map((result) => result.metrics.wpm)),
    lastTen: [...lastTen].reverse(),
  };
}

function historyValue(result: TypingResult, key: HistorySortKey): string | number {
  if (key === "completedAt") return result.completedAt;
  if (key === "test") return formatTestLabel(result);
  if (key === "wpm") return result.metrics.wpm;
  if (key === "raw") return result.metrics.raw;
  if (key === "accuracy") return result.metrics.accuracy;
  return result.metrics.consistency;
}

export function filterAndSortHistory(
  results: readonly TypingResult[],
  filter: HistoryFilter,
  key: HistorySortKey,
  direction: SortDirection,
) {
  return results
    .filter((result) => filter === "all" || result.config.mode === filter)
    .sort((left, right) => {
      const leftValue = historyValue(left, key);
      const rightValue = historyValue(right, key);
      const comparison = leftValue > rightValue ? 1 : leftValue < rightValue ? -1 : 0;
      return direction === "ascending" ? comparison : -comparison;
    });
}

function localDayKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface ActivityDay {
  key: string;
  date: Date;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

export function buildActivityDays(results: readonly TypingResult[], today = new Date()): ActivityDay[] {
  const counts = new Map<string, number>();
  for (const result of results) {
    const key = localDayKey(new Date(result.completedAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  end.setDate(end.getDate() + (6 - end.getDay()));
  const start = new Date(end);
  start.setDate(start.getDate() - 370);
  const todayKey = localDayKey(today);

  return Array.from({ length: 371 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = localDayKey(date);
    const count = counts.get(key) ?? 0;
    const level = count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4;
    return { key, date, count, level, future: key > todayKey };
  });
}

export function personalBestKey(mode: ResultMode, value: number | string) {
  return resultModeKey(mode, value);
}
