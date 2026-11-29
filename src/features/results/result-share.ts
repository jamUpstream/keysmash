import { resultModeKey, type ResultMode, type TypingResult } from "@/data/types";

interface SharedResultPayload {
  v: 1;
  m: ResultMode;
  x: number | string;
  s: number;
  l: TypingResult["config"]["wordList"];
  p?: 1;
  n?: 1;
  w: number;
  r: number;
  a: number;
  c: number;
  co: number;
  ic: number;
  ex: number;
  mi: number;
  d: number;
  t: string;
  pb?: 1;
}

function base64Url(value: string) {
  return btoa(value).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function fromBase64Url(value: string) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  return atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
}

function finiteBetween(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= minimum && value <= maximum;
}

function wholeBetween(value: unknown, minimum: number, maximum: number): value is number {
  return finiteBetween(value, minimum, maximum) && Number.isInteger(value);
}

function isSharedPayload(value: unknown): value is SharedResultPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Record<string, unknown>;
  const validMode = payload.m === "time" || payload.m === "words" || payload.m === "quote" || payload.m === "zen";
  const validValue = finiteBetween(payload.x, 0, 10_000)
    || (typeof payload.x === "string" && payload.x.length > 0 && payload.x.length <= 32);
  const validList = payload.l === "english-200" || payload.l === "english-1k" || payload.l === "code";
  return payload.v === 1
    && validMode
    && validValue
    && wholeBetween(payload.s, 0, 0xffff_ffff)
    && validList
    && (payload.p === undefined || payload.p === 1)
    && (payload.n === undefined || payload.n === 1)
    && finiteBetween(payload.w, 0, 5_000)
    && finiteBetween(payload.r, 0, 5_000)
    && finiteBetween(payload.a, 0, 100)
    && finiteBetween(payload.c, 0, 100)
    && wholeBetween(payload.co, 0, 1_000_000)
    && wholeBetween(payload.ic, 0, 1_000_000)
    && wholeBetween(payload.ex, 0, 1_000_000)
    && wholeBetween(payload.mi, 0, 1_000_000)
    && wholeBetween(payload.d, 0, 86_400_000)
    && typeof payload.t === "string"
    && payload.t.length <= 32
    && Number.isFinite(Date.parse(payload.t))
    && (payload.pb === undefined || payload.pb === 1);
}

function sharePayload(result: TypingResult): SharedResultPayload {
  return {
    v: 1,
    m: result.config.mode,
    x: result.config.value,
    s: result.config.seed >>> 0,
    l: result.config.wordList,
    ...(result.config.punctuation ? { p: 1 as const } : {}),
    ...(result.config.numbers ? { n: 1 as const } : {}),
    w: result.metrics.wpm,
    r: result.metrics.raw,
    a: result.metrics.accuracy,
    c: result.metrics.consistency,
    co: result.counts.correct,
    ic: result.counts.incorrect,
    ex: result.counts.extra,
    mi: result.counts.missed,
    d: Math.round(result.durationMs),
    t: result.completedAt,
    ...(result.isPersonalBest ? { pb: 1 as const } : {}),
  };
}

export function createResultShareUrl(result: TypingResult, origin: string) {
  const url = new URL("/results", origin);
  url.searchParams.set("share", base64Url(JSON.stringify(sharePayload(result))));
  return url.toString();
}

export function decodeSharedResult(token: string): TypingResult | undefined {
  if (token.length === 0 || token.length > 2_000) return undefined;
  try {
    const payload: unknown = JSON.parse(fromBase64Url(token));
    if (!isSharedPayload(payload)) return undefined;
    const completedAt = new Date(payload.t).toISOString();
    return {
      schemaVersion: 1,
      id: `shared-${token.slice(0, 12)}`,
      testId: `shared:${payload.m}:${payload.x}:${payload.s}`,
      modeKey: resultModeKey(payload.m, payload.x),
      startedAt: new Date(Date.parse(completedAt) - payload.d).toISOString(),
      completedAt,
      durationMs: payload.d,
      config: {
        mode: payload.m,
        value: payload.x,
        seed: payload.s,
        wordList: payload.l,
        generatorVersion: 1,
        punctuation: payload.p === 1,
        numbers: payload.n === 1,
      },
      metrics: {
        wpm: payload.w,
        raw: payload.r,
        accuracy: payload.a,
        consistency: payload.c,
      },
      counts: {
        correct: payload.co,
        incorrect: payload.ic,
        extra: payload.ex,
        missed: payload.mi,
      },
      samples: [],
      isPersonalBest: payload.pb === 1,
      syncState: "local",
    };
  } catch {
    return undefined;
  }
}
