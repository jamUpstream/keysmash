"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { localStore } from "@/data/local/local-store";
import { isTypingResult, type TypingResult } from "@/data/types";

import { sessionResultKey } from "./result-factory";
import styles from "./results-screen.module.css";

const syncStripKey = "keysmash.sync-strip-dismissed";

function readSessionResult() {
  try {
    const value = sessionStorage.getItem(sessionResultKey);
    if (!value) return undefined;
    const parsed: unknown = JSON.parse(value);
    return isTypingResult(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function formatDuration(durationMs: number) {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1_000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}:${String(seconds).padStart(2, "0")}` : `${seconds}s`;
}

function ResultChart({ result }: { result: TypingResult }) {
  const samples = result.samples.length > 0
    ? result.samples
    : [{
        second: Math.max(1, Math.round(result.durationMs / 1_000)),
        wpm: result.metrics.wpm,
        raw: result.metrics.raw,
        rawPerSecond: result.metrics.raw,
        errors: result.counts.incorrect + result.counts.extra,
      }];
  const ceiling = Math.max(
    20,
    Math.ceil(Math.max(...samples.flatMap((sample) => [sample.wpm, sample.raw])) / 20) * 20,
  );
  const point = (value: number, index: number) => {
    const x = samples.length === 1 ? 364 : 48 + (index / (samples.length - 1)) * 632;
    const y = 220 - (Math.min(value, ceiling) / ceiling) * 188;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const wpmPoints = samples.map((sample, index) => point(sample.wpm, index)).join(" ");
  const rawPoints = samples.map((sample, index) => point(sample.raw, index)).join(" ");

  return (
    <div className={styles.chartCard}>
      <div className={styles.chartHeader}>
        <div>
          <span className={styles.eyebrow}>speed over time</span>
          <h2>Rhythm check</h2>
        </div>
        <div className={styles.legend} aria-hidden="true">
          <span><i data-series="wpm" />wpm</span>
          <span><i data-series="raw" />raw</span>
          <span><i data-series="error" />errors</span>
        </div>
      </div>
      <svg
        className={styles.chart}
        role="img"
        viewBox="0 0 720 270"
        aria-labelledby="result-chart-title result-chart-description"
      >
        <title id="result-chart-title">WPM and raw typing speed</title>
        <desc id="result-chart-description">
          WPM finished at {Math.round(result.metrics.wpm)} and raw speed finished at {Math.round(result.metrics.raw)}. Error dots mark seconds with typing mistakes.
        </desc>
        {[0, 0.5, 1].map((ratio) => {
          const y = 220 - ratio * 188;
          return (
            <g key={ratio}>
              <line className={styles.gridLine} x1="48" x2="680" y1={y} y2={y} />
              <text className={styles.axisLabel} x="8" y={y + 4}>{Math.round(ceiling * ratio)}</text>
            </g>
          );
        })}
        <polyline className={styles.rawLine} points={rawPoints} pathLength="1" />
        <polyline className={styles.wpmLine} points={wpmPoints} pathLength="1" />
        {samples.map((sample, index) => {
          if (sample.errors === 0) return null;
          const [x, y] = point(sample.raw, index).split(",");
          return (
            <circle key={`${sample.second}-${index}`} className={styles.errorDot} cx={x} cy={y} r="5">
              <title>{sample.errors} {sample.errors === 1 ? "error" : "errors"} at {sample.second}s</title>
            </circle>
          );
        })}
        <text className={styles.axisLabel} x="48" y="250">0s</text>
        <text className={styles.axisLabel} x="650" y="250" textAnchor="end">
          {Math.max(1, Math.round(result.durationMs / 1_000))}s
        </text>
      </svg>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className={styles.metric}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ResultView({ result }: { result: TypingResult }) {
  const [stripVisible, setStripVisible] = useState(false);
  const targetParameters = new URLSearchParams({
    mode: result.config.mode,
    value: String(result.config.value),
    list: result.config.wordList,
    punct: String(result.config.punctuation ?? false),
    nums: String(result.config.numbers ?? false),
  });
  const repeatHref = `/?${targetParameters.toString()}&seed=${result.config.seed}`;
  const nextHref = `/?${targetParameters.toString()}&seed=${(result.config.seed + 1) >>> 0}`;
  const modeLabel = result.config.mode === "time"
    ? `${result.config.value} seconds`
    : result.config.mode === "words"
      ? `${result.config.value} words`
      : result.config.mode === "quote"
        ? String(result.config.value).replace(/^.*-/, "")
        : "free typing";

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setStripVisible(localStorage.getItem(syncStripKey) !== "true");
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const summary = useMemo(
    () => `${Math.round(result.metrics.wpm)} words per minute, ${result.metrics.accuracy.toFixed(1)} percent accuracy, ${result.metrics.consistency.toFixed(1)} percent consistency.`,
    [result],
  );

  return (
    <div className={styles.page}>
      <p className={styles.srOnly} aria-live="polite">{summary}</p>
      {stripVisible ? (
        <aside className={styles.syncStrip} aria-label="Guest account notice">
          <span aria-hidden="true">↗</span>
          <p><strong>Keep this run.</strong> Login to sync your history and join the leaderboard.</p>
          <button
            type="button"
            aria-label="Dismiss login notice"
            onClick={() => {
              localStorage.setItem(syncStripKey, "true");
              setStripVisible(false);
            }}
          >
            ×
          </button>
        </aside>
      ) : null}

      <header className={styles.resultHeading}>
        <div>
          <span className={styles.eyebrow}>test complete</span>
          <h1>You smashed it.</h1>
        </div>
        <div className={styles.testStamp}>
          <strong>{result.config.mode}</strong>
          <span>{modeLabel}</span>
        </div>
      </header>

      <div className={styles.resultGrid}>
        <section className={styles.scoreColumn} aria-label="Primary results">
          <div className={styles.wpmCard}>
            {result.isPersonalBest ? <span className={styles.pbBadge}>new pb!</span> : null}
            <span>wpm</span>
            <strong>{Math.round(result.metrics.wpm)}</strong>
            <small>words per minute</small>
          </div>
          <div className={styles.secondaryScores}>
            <div><span>raw</span><strong>{Math.round(result.metrics.raw)}</strong></div>
            <div><span>accuracy</span><strong>{result.metrics.accuracy.toFixed(1)}%</strong></div>
          </div>
        </section>
        <ResultChart result={result} />
      </div>

      <section className={styles.metrics} aria-label="Detailed results">
        <Metric label="consistency" value={`${result.metrics.consistency.toFixed(1)}%`} />
        <Metric label="correct" value={result.counts.correct} />
        <Metric label="incorrect" value={result.counts.incorrect} />
        <Metric label="extra" value={result.counts.extra} />
        <Metric label="missed" value={result.counts.missed} />
        <Metric label="time" value={formatDuration(result.durationMs)} />
      </section>

      <div className={styles.bottomRow}>
        <p><strong>Saved on this device only.</strong> Clearing browser data removes guest history.</p>
        <div className={styles.actions}>
          <Link className={styles.repeatButton} href={repeatHref} prefetch={false}>↻ repeat same</Link>
          <Link className={styles.nextButton} href={nextHref} prefetch={false}>next test →</Link>
        </div>
      </div>
    </div>
  );
}

export function ResultsScreen() {
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "ready"; result: TypingResult }
    | { status: "missing" }
  >({ status: "loading" });

  useEffect(() => {
    let active = true;
    void (async () => {
      const id = new URLSearchParams(window.location.search).get("test");
      const sessionResult = readSessionResult();
      try {
        const stored = id
          ? await localStore.getResult(id)
          : await localStore.getLatestResult();
        if (active) setState(stored || sessionResult ? { status: "ready", result: stored ?? sessionResult! } : { status: "missing" });
      } catch {
        if (active) setState(sessionResult ? { status: "ready", result: sessionResult } : { status: "missing" });
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (state.status === "loading") {
    return <div className={styles.messageCard} role="status">Crunching your run…</div>;
  }
  if (state.status === "missing") {
    return (
      <div className={styles.messageCard}>
        <span className={styles.eyebrow}>nothing to show yet</span>
        <h1>Finish a test first.</h1>
        <p>Your result will land here and stay saved on this device.</p>
        <Link className={styles.nextButton} href="/" prefetch={false}>start typing →</Link>
      </div>
    );
  }
  return <ResultView result={state.result} />;
}
