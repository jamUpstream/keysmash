import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TagIcon } from "@/components/tag-icon";
import { createPublicServerClient } from "@/lib/supabase/server";

import styles from "./profile.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Public profile" };

interface PublicProfile {
  handle: string;
  display_name: string;
  tag: string | null;
  tag_description: string | null;
  joined_at: string;
  tests_completed: number;
  time_typed_ms: number;
  average_wpm: number | null;
  average_accuracy: number | null;
  best_15_wpm: number | null;
  best_15_accuracy: number | null;
  best_60_wpm: number | null;
  best_60_accuracy: number | null;
  leaderboard_15_rank: number | null;
  leaderboard_60_rank: number | null;
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || typeof value === "number";
}

function isPublicProfile(value: unknown): value is PublicProfile {
  if (typeof value !== "object" || value === null) return false;
  const profile = value as Record<string, unknown>;
  return typeof profile.handle === "string"
    && typeof profile.display_name === "string"
    && (profile.tag === null || typeof profile.tag === "string")
    && (profile.tag_description === null || typeof profile.tag_description === "string")
    && typeof profile.joined_at === "string"
    && typeof profile.tests_completed === "number"
    && typeof profile.time_typed_ms === "number"
    && isNullableNumber(profile.average_wpm)
    && isNullableNumber(profile.average_accuracy)
    && isNullableNumber(profile.best_15_wpm)
    && isNullableNumber(profile.best_15_accuracy)
    && isNullableNumber(profile.best_60_wpm)
    && isNullableNumber(profile.best_60_accuracy)
    && isNullableNumber(profile.leaderboard_15_rank)
    && isNullableNumber(profile.leaderboard_60_rank);
}

function formatDuration(milliseconds: number) {
  const totalMinutes = Math.round(milliseconds / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

export default async function ProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const client = createPublicServerClient();
  if (!client) notFound();
  const { data, error } = await client.rpc("get_keysmash_public_profile", { p_handle: handle }).maybeSingle();
  if (error || !isPublicProfile(data)) notFound();

  const joined = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(new Date(data.joined_at));
  return (
    <div className={styles.page}>
      <section className={styles.identity}>
        <span className={styles.avatar} aria-hidden="true">{initials(data.display_name)}</span>
        <div><p className={styles.eyebrow}>public typist</p><h1>{data.display_name}</h1><p className={styles.handle}>@{data.handle}</p></div>
        {data.tag ? <span className={styles.tag} data-tooltip={data.tag_description ?? data.tag} tabIndex={0} aria-label={`${data.tag}. ${data.tag_description ?? "KEYSMASH title"}`}><TagIcon />{data.tag}</span> : null}
        <p className={styles.joined}>smashing since {joined}</p>
      </section>

      <section className={styles.summary} aria-label="Public typing summary">
        <div><small>tests completed</small><strong>{data.tests_completed.toLocaleString()}</strong></div>
        <div><small>time typed</small><strong>{formatDuration(data.time_typed_ms)}</strong></div>
        <div><small>average wpm</small><strong>{data.average_wpm === null ? "−" : Math.round(data.average_wpm)}</strong></div>
        <div><small>average accuracy</small><strong>{data.average_accuracy === null ? "−" : `${data.average_accuracy.toFixed(1)}%`}</strong></div>
      </section>

      <section className={styles.bests}>
        <header><p className={styles.eyebrow}>all-time leaderboard</p><h2>Best smashes</h2></header>
        <article><small>15 seconds</small><strong>{data.best_15_wpm === null ? "−" : Math.round(data.best_15_wpm)}</strong><span>{data.best_15_wpm === null ? "no accepted score" : `${data.best_15_accuracy?.toFixed(1)}% accuracy`}</span><b>{data.leaderboard_15_rank === null ? "unranked" : `#${data.leaderboard_15_rank}`}</b></article>
        <article><small>60 seconds</small><strong>{data.best_60_wpm === null ? "−" : Math.round(data.best_60_wpm)}</strong><span>{data.best_60_wpm === null ? "no accepted score" : `${data.best_60_accuracy?.toFixed(1)}% accuracy`}</span><b>{data.leaderboard_60_rank === null ? "unranked" : `#${data.leaderboard_60_rank}`}</b></article>
      </section>
    </div>
  );
}
