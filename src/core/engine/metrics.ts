import type { MetricInputs, TypingMetrics } from "./types";

function average(values: readonly number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function calculateConsistency(rawPerSecond: readonly number[]) {
  if (rawPerSecond.length === 0) return 0;

  const mean = average(rawPerSecond);
  if (mean === 0) return 0;

  const variance = average(
    rawPerSecond.map((value) => (value - mean) ** 2),
  );
  const coefficientOfVariation = Math.sqrt(variance) / mean;
  const cv = coefficientOfVariation;
  // consistency = 100 * (1 - tanh(cv + cv^3/3 + cv^5/5))
  const score = 100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5));

  return Math.min(100, Math.max(0, score));
}

export function calculateMetrics(inputs: MetricInputs): TypingMetrics {
  const minutes = inputs.durationMs / 60_000;

  // wpm = (correctChars / 5) / minutes; raw = (allTypedChars / 5) / minutes
  const wpm = minutes > 0 ? inputs.correctChars / 5 / minutes : 0;
  const raw = minutes > 0 ? inputs.allTypedChars / 5 / minutes : 0;
  // accuracy = correctKeystrokes / totalKeystrokes * 100
  const accuracy =
    inputs.totalKeystrokes > 0
      ? (inputs.correctKeystrokes / inputs.totalKeystrokes) * 100
      : 100;

  return {
    wpm,
    raw,
    accuracy,
    consistency: calculateConsistency(inputs.rawPerSecond),
  };
}
