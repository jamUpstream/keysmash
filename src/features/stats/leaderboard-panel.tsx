"use client";

import { useEffect, useState } from "react";

import styles from "@/app/stats/stats.module.css";
import { useAuth } from "@/features/auth/auth-provider";
import { onlineFeaturesEnabled } from "@/lib/feature-flags";

interface LeaderboardEntry {
  rank: number;
  result_id: string;
  display_name: string;
  mode_seconds: number;
  wpm: number;
  raw_wpm: number;
  accuracy: number;
  consistency: number;
  completed_at: string;
}
function isEntry(value: unknown): value is LeaderboardEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.rank === "number"
    && typeof entry.result_id === "string"
    && typeof entry.display_name === "string"
    && typeof entry.mode_seconds === "number"
    && typeof entry.wpm === "number"
    && typeof entry.raw_wpm === "number"
    && typeof entry.accuracy === "number"
    && typeof entry.consistency === "number"
    && typeof entry.completed_at === "string";
}

export function LeaderboardPanel() {
  const auth = useAuth();
  const [period, setPeriod] = useState<"daily" | "all">("daily");
  const [seconds, setSeconds] = useState<15 | 60>(15);
  const [state, setState] = useState<{ loading: boolean; entries: LeaderboardEntry[]; error?: string }>({ loading: true, entries: [] });

  useEffect(() => {
    if (!onlineFeaturesEnabled) return;
    const controller = new AbortController();
    void fetch(`/api/leaderboard?period=${period}&seconds=${seconds}`, {
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error("Leaderboard is unavailable.");
      const body: unknown = await response.json();
      const entries = typeof body === "object" && body !== null && "entries" in body
        ? (body as { entries: unknown }).entries
        : [];
      setState({ loading: false, entries: Array.isArray(entries) ? entries.filter(isEntry) : [] });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setState({ loading: false, entries: [], error: error instanceof Error ? error.message : "Leaderboard is unavailable." });
      }
    });
    return () => controller.abort();
  }, [period, seconds]);

  if (!onlineFeaturesEnabled) return null;
  return (
    <section className={`${styles.panel} ${styles.leaderboard}`}>
      <div className={styles.leaderboardHeader}>
        <div><h2>Leaderboard</h2><p>Public scores. Guests can look; login is required to submit.</p></div>
        <div className={styles.leaderboardControls}>
          <div className={styles.filters} aria-label="Leaderboard period">
            <button className={period === "daily" ? styles.selected : undefined} type="button" onClick={() => setPeriod("daily")}>daily</button>
            <button className={period === "all" ? styles.selected : undefined} type="button" onClick={() => setPeriod("all")}>all time</button>
          </div>
          <div className={styles.filters} aria-label="Leaderboard mode">
            <button className={seconds === 15 ? styles.selected : undefined} type="button" onClick={() => setSeconds(15)}>15s</button>
            <button className={seconds === 60 ? styles.selected : undefined} type="button" onClick={() => setSeconds(60)}>60s</button>
          </div>
        </div>
      </div>
      {state.loading ? <p role="status">Loading scores…</p> : state.error ? <p role="status">{state.error}</p> : state.entries.length === 0 ? <p>No accepted scores here yet. First smash is up for grabs.</p> : (
        <div className={styles.tableScroll}><table><thead><tr><th>rank</th><th>typist</th><th>wpm</th><th>accuracy</th><th>consistency</th></tr></thead><tbody>
          {state.entries.map((entry) => <tr key={entry.result_id}><td>#{entry.rank}</td><td>{entry.display_name}</td><td><b>{Math.round(entry.wpm)}</b></td><td>{entry.accuracy.toFixed(1)}%</td><td>{entry.consistency.toFixed(1)}%</td></tr>)}
        </tbody></table></div>
      )}
      {!auth.user ? <button className={styles.leaderboardLogin} type="button" onClick={auth.openLogin}>login to submit your scores</button> : null}
    </section>
  );
}
