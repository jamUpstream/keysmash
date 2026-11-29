"use client";

import { useEffect, useMemo, useState } from "react";

import styles from "@/app/stats/stats.module.css";
import { localStore } from "@/data/local/local-store";
import { readTestsStarted } from "@/data/local/session-stats";
import type { TypingResult } from "@/data/types";
import { resultsUpdatedEvent } from "@/data/remote/sync-queue";
import { useAuth } from "@/features/auth/auth-provider";

import { LeaderboardPanel } from "./leaderboard-panel";

import {
  buildActivityDays,
  filterAndSortHistory,
  formatTestLabel,
  getPersonalBests,
  personalBestKey,
  personalBestModes,
  summarizeResults,
  type HistoryFilter,
  type HistorySortKey,
  type SortDirection,
} from "./stats-model";

const historyFilters: readonly HistoryFilter[] = ["all", "time", "words", "quote", "zen"];
const historyColumns: readonly [HistorySortKey, string][] = [
  ["completedAt", "date"],
  ["test", "test"],
  ["wpm", "wpm"],
  ["raw", "raw"],
  ["accuracy", "acc"],
  ["consistency", "cons"],
];

const dateFormatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const activityDateFormatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });

function formatDuration(durationMs: number) {
  const minutes = Math.round(durationMs / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

function TrendChart({ results }: { results: readonly TypingResult[] }) {
  if (results.length === 0) {
    return <div className={styles.emptyChart}>Your trend will appear after your first test.</div>;
  }

  const width = 560;
  const height = 190;
  const left = 38;
  const right = 12;
  const top = 12;
  const bottom = 28;
  const values = results.map((result) => result.metrics.wpm);
  const minimum = Math.max(0, Math.floor((Math.min(...values) - 10) / 10) * 10);
  const maximum = Math.max(minimum + 20, Math.ceil((Math.max(...values) + 10) / 10) * 10);
  const point = (value: number, index: number) => ({
    x: results.length === 1 ? (left + width - right) / 2 : left + (index / (results.length - 1)) * (width - left - right),
    y: top + (height - top - bottom) * (1 - (value - minimum) / (maximum - minimum)),
  });
  const path = results.map((result, index) => {
    const { x, y } = point(result.metrics.wpm, index);
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");

  return (
    <svg className={styles.trendChart} viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby="trend-title trend-description">
      <title id="trend-title">Words per minute over the last ten tests</title>
      <desc id="trend-description">From {Math.round(values[0])} to {Math.round(values.at(-1) ?? values[0])} words per minute.</desc>
      {[0, 1, 2, 3].map((step) => {
        const value = minimum + ((maximum - minimum) * step) / 3;
        const y = point(value, 0).y;
        return <g key={step}><line className={styles.gridLine} x1={left} x2={width - right} y1={y} y2={y} /><text className={styles.axisLabel} x={left - 7} y={y + 4} textAnchor="end">{Math.round(value)}</text></g>;
      })}
      <path className={styles.trendLine} d={path} />
      {results.map((result, index) => {
        const { x, y } = point(result.metrics.wpm, index);
        return <rect className={styles.trendPoint} key={result.id} x={x - 6} y={y - 6} width="12" height="12"><title>{Math.round(result.metrics.wpm)} WPM, {formatTestLabel(result)}</title></rect>;
      })}
    </svg>
  );
}

export function StatsScreen() {
  const auth = useAuth();
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; results: TypingResult[]; startedTests: number }>({ status: "loading", results: [], startedTests: 0 });
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [sortKey, setSortKey] = useState<HistorySortKey>("completedAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("descending");
  useEffect(() => {
    let active = true;
    const load = () => void localStore.listResults().then(
      (results) => { if (active) setState({ status: "ready", results, startedTests: readTestsStarted() }); },
      () => { if (active) setState({ status: "error", results: [], startedTests: readTestsStarted() }); },
    );
    load();
    window.addEventListener(resultsUpdatedEvent, load);
    return () => { active = false; window.removeEventListener(resultsUpdatedEvent, load); };
  }, []);

  const bests = useMemo(() => getPersonalBests(state.results), [state.results]);
  const summary = useMemo(() => summarizeResults(state.results, state.startedTests), [state.results, state.startedTests]);
  const activity = useMemo(() => buildActivityDays(state.results), [state.results]);
  const history = useMemo(
    () => filterAndSortHistory(state.results, filter, sortKey, sortDirection),
    [filter, sortDirection, sortKey, state.results],
  );

  function changeSort(key: HistorySortKey) {
    if (key === sortKey) {
      setSortDirection((current) => current === "descending" ? "ascending" : "descending");
    } else {
      setSortKey(key);
      setSortDirection("descending");
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}><h1>Your stats</h1><span>{auth.user ? "synced + saved locally" : "saved on this device only"}</span></header>

      <section className={styles.pbGrid} aria-label="Personal bests">
        {personalBestModes.map(([mode, value]) => {
          const result = bests.get(personalBestKey(mode, value));
          return <article className={styles.card} key={`${mode}-${value}`}><small>{mode} {value}</small><b>{result ? Math.round(result.metrics.wpm) : "−"}</b><span>{result ? "wpm personal best" : "not played yet"}</span></article>;
        })}
      </section>

      <div className={styles.grid}>
        <section className={`${styles.panel} ${styles.trend}`}><h2>Last 10 tests</h2><TrendChart results={summary.lastTen} /></section>
        <section className={styles.panel}><h2>All time</h2><dl className={styles.totals}>
          <div><dt>time typed</dt><dd>{formatDuration(summary.totalDurationMs)}</dd></div>
          <div><dt>completed</dt><dd>{summary.completedTests}</dd></div>
          <div><dt>started</dt><dd>{summary.startedTests}</dd></div>
          <div><dt>avg last 10</dt><dd>{summary.lastTen.length ? `${Math.round(summary.lastTenAverageWpm)} wpm` : "−"}</dd></div>
          <div><dt>average wpm</dt><dd>{state.results.length ? Math.round(summary.averageWpm) : "−"}</dd></div>
          <div><dt>average accuracy</dt><dd>{state.results.length ? `${summary.averageAccuracy.toFixed(1)}%` : "−"}</dd></div>
        </dl></section>
      </div>

      <section className={`${styles.panel} ${styles.activityPanel}`}>
        <div className={styles.sectionHeading}><div><h2>Activity, last 12 months</h2><p>{summary.completedTests} completed {summary.completedTests === 1 ? "test" : "tests"}</p></div><div className={styles.heatLegend} aria-hidden="true"><span>less</span>{[0, 1, 2, 3, 4].map((level) => <i data-level={level} key={level} />)}<span>more</span></div></div>
        <div className={styles.heatmap} role="img" aria-label={`${summary.completedTests} completed ${summary.completedTests === 1 ? "test" : "tests"} in the last 12 months`}>
          {activity.map((day) => <i aria-hidden="true" key={day.key} data-level={day.future ? 0 : day.level} data-future={day.future || undefined} title={day.future ? undefined : `${activityDateFormatter.format(day.date)}: ${day.count} ${day.count === 1 ? "test" : "tests"}`} />)}
        </div>
      </section>

      <LeaderboardPanel />

      <section className={`${styles.panel} ${styles.history}`}>
        <div className={styles.historyHeader}><div><h2>History</h2><p>{state.status === "loading" ? "Loading local results…" : state.status === "error" ? "Local history could not be read." : `${history.length} ${history.length === 1 ? "result" : "results"}`}</p></div><div className={styles.filters} aria-label="Filter history by mode">{historyFilters.map((value) => <button className={filter === value ? styles.selected : undefined} type="button" aria-pressed={filter === value} key={value} onClick={() => setFilter(value)}>{value}</button>)}</div></div>
        <div className={styles.tableScroll}>
          <table>
            <thead><tr>{historyColumns.map(([key, label]) => <th scope="col" aria-sort={sortKey === key ? sortDirection : "none"} key={key}><button type="button" onClick={() => changeSort(key)}>{label}{sortKey === key ? <span aria-hidden="true">{sortDirection === "descending" ? " ▼" : " ▲"}</span> : null}</button></th>)}</tr></thead>
            <tbody>
              {history.map((result) => <tr key={result.id}><td><time dateTime={result.completedAt}>{dateFormatter.format(new Date(result.completedAt))}</time></td><td>{formatTestLabel(result)}</td><td><b>{Math.round(result.metrics.wpm)}</b>{bests.get(result.modeKey)?.id === result.id ? <span className={styles.pbBadge}>PB</span> : null}</td><td>{Math.round(result.metrics.raw)}</td><td>{result.metrics.accuracy.toFixed(1)}%</td><td>{result.metrics.consistency.toFixed(1)}%</td></tr>)}
              {state.status === "ready" && history.length === 0 ? <tr><td className={styles.emptyHistory} colSpan={6}>{state.results.length === 0 ? "Finish a test and it will land here." : `No ${filter} tests yet.`}</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
      <p className={styles.localNote}>{auth.user ? "Logout keeps the local copy. Clear local data does not delete synced account history." : "Clearing browser data removes this guest history."}</p>
    </div>
  );
}
