"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { useTheme } from "@/components/theme/theme-provider";
import { localStore } from "@/data/local/local-store";
import { resultsUpdatedEvent } from "@/data/remote/sync-queue";
import { isTypingResult, type TypingResult } from "@/data/types";
import { useSettings } from "@/features/settings/settings-provider";
import { useAuth } from "@/features/auth/auth-provider";

import { createResultCardFile, downloadResultCard } from "./result-card";
import { resultShareText, resultStorageMessage, sessionResultKey } from "./result-factory";
import { createResultShareUrl, decodeSharedResult } from "./result-share";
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

function CountUp({
  value,
  decimals = 0,
  suffix = "",
  reducedMotion,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  reducedMotion: boolean;
}) {
  const [display, setDisplay] = useState(reducedMotion ? value : 0);

  useEffect(() => {
    if (reducedMotion) {
      const frame = requestAnimationFrame(() => setDisplay(value));
      return () => cancelAnimationFrame(frame);
    }
    let frame = 0;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / 700);
      setDisplay(value * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion, value]);

  return <>{display.toFixed(decimals)}{suffix}</>;
}

function Confetti({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <div className={styles.confetti} aria-hidden="true">
      {Array.from({ length: 46 }, (_, index) => {
        const angle = (index * 137.5 * Math.PI) / 180;
        const distance = 145 + (index % 7) * 24;
        const style = {
          "--confetti-x": `${Math.cos(angle) * distance}px`,
          "--confetti-y": `${Math.sin(angle) * distance - 110}px`,
          "--confetti-turn": `${180 + (index % 5) * 90}deg`,
          "--confetti-delay": `${(index % 6) * 18}ms`,
        } as CSSProperties;
        return <i key={index} data-color={index % 4} style={style} />;
      })}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={styles.metric}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function SharedBrand() {
  return (
    <Link className={styles.sharedBrand} href="/" aria-label="KEYSMASH typing test" prefetch={false}>
      <span aria-hidden="true">K</span>
      <strong>KEY<em>SMASH</em></strong>
    </Link>
  );
}

function SharedResultView({ result }: { result: TypingResult }) {
  const parameters = new URLSearchParams({
    mode: result.config.mode,
    value: String(result.config.value),
    list: result.config.wordList,
    punct: String(result.config.punctuation ?? false),
    nums: String(result.config.numbers ?? false),
    seed: String(result.config.seed),
  });
  const challengeHref = `/?${parameters.toString()}`;
  const errors = result.counts.incorrect + result.counts.extra + result.counts.missed;
  const modeLabel = result.config.mode === "time"
    ? `${result.config.value} second test`
    : result.config.mode === "words"
      ? `${result.config.value} word test`
      : result.config.mode === "quote"
        ? `${String(result.config.value).replace(/^.*-/, "")} quote`
        : "zen test";

  return (
    <div className={styles.sharedPage}>
      <SharedBrand />
      <header className={styles.sharedHeading}>
        <span className={styles.eyebrow}>shared smash</span>
        <h1>Someone set the bar.</h1>
        <p>Here is the run. Your keyboard gets the last word.</p>
      </header>

      <section className={styles.sharedResultCard} aria-label={`Shared result: ${Math.round(result.metrics.wpm)} words per minute`}>
        <header>
          <strong>KEYSMASH RESULT</strong>
          <span>{modeLabel}</span>
        </header>
        <div className={styles.sharedScoreGrid}>
          <div className={styles.sharedWpm}>
            {result.isPersonalBest ? <span>new pb!</span> : null}
            <small>wpm</small>
            <strong>{Math.round(result.metrics.wpm)}</strong>
            <p>words per minute</p>
          </div>
          <div className={styles.sharedDetails}>
            <div><span>raw</span><strong>{Math.round(result.metrics.raw)}</strong></div>
            <div><span>accuracy</span><strong>{result.metrics.accuracy.toFixed(1)}%</strong></div>
            <div><span>consistency</span><strong>{result.metrics.consistency.toFixed(1)}%</strong></div>
            <div><span>errors</span><strong>{errors}</strong></div>
          </div>
        </div>
        <footer>
          <span>{result.counts.correct} correct</span>
          <span>{formatDuration(result.durationMs)}</span>
          <span>display-only result</span>
        </footer>
      </section>

      <section className={styles.sharedChallenge}>
        <div>
          <span className={styles.eyebrow}>your turn</span>
          <h2>Think you can beat {Math.round(result.metrics.wpm)} WPM?</h2>
          <p>Take the same test. No account required.</p>
        </div>
        <Link href={challengeHref} prefetch={false}>smash this test <span aria-hidden="true">→</span></Link>
      </section>
      <p className={styles.sharedDisclosure}>Shared results are display-only and not leaderboard verified. No keystrokes or account data are included.</p>
    </div>
  );
}

function ResultView({ result }: { result: TypingResult }) {
  const router = useRouter();
  const { theme } = useTheme();
  const { settings } = useSettings();
  const auth = useAuth();
  const storageMessage = resultStorageMessage(result, Boolean(auth.user));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [stripVisible, setStripVisible] = useState(false);
  const [sharePreview, setSharePreview] = useState<{
    file: File;
    imageUrl: string;
    shareUrl: string;
  }>();
  const [cardStatus, setCardStatus] = useState<
    "idle" | "building" | "saved" | "sharing" | "shared" | "image-copied" | "link-copied" | "failed"
  >("idle");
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

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!sharePreview || !dialog) return;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();
    return () => {
      root.style.overflow = previousOverflow;
    };
  }, [sharePreview]);

  useEffect(() => {
    return () => {
      if (sharePreview) URL.revokeObjectURL(sharePreview.imageUrl);
    };
  }, [sharePreview]);

  useEffect(() => {
    const handleNextTest = (event: KeyboardEvent) => {
      if (
        event.key !== "Tab"
        || event.altKey
        || event.ctrlKey
        || event.metaKey
        || event.shiftKey
        || (event.target instanceof HTMLElement
          && event.target.closest("a, button, input, textarea, select, [contenteditable='true']"))
      ) return;
      event.preventDefault();
      router.push(nextHref);
    };
    window.addEventListener("keydown", handleNextTest);
    return () => window.removeEventListener("keydown", handleNextTest);
  }, [nextHref, router]);

  const summary = useMemo(
    () => `${Math.round(result.metrics.wpm)} words per minute, ${result.metrics.accuracy.toFixed(1)} percent accuracy, ${result.metrics.consistency.toFixed(1)} percent consistency.`,
    [result],
  );
  const openSharePreview = async () => {
    setCardStatus("building");
    try {
      const shareUrl = createResultShareUrl(result, window.location.origin);
      const file = await createResultCardFile(result, theme, new URL(shareUrl).host);
      setSharePreview({ file, imageUrl: URL.createObjectURL(file), shareUrl });
      setCardStatus("idle");
    } catch {
      setCardStatus("failed");
    }
  };
  const closeSharePreview = () => dialogRef.current?.close();
  const savePhoto = () => {
    if (!sharePreview) return;
    downloadResultCard(sharePreview.file);
    setCardStatus("saved");
  };
  const copyResultLink = async () => {
    if (!sharePreview) return;
    try {
      await navigator.clipboard.writeText(sharePreview.shareUrl);
      setCardStatus("link-copied");
    } catch {
      setCardStatus("failed");
    }
  };
  const shareImage = async () => {
    if (!sharePreview) return;
    const text = resultShareText(result);
    setCardStatus("sharing");
    if (
      typeof navigator.share === "function"
      && typeof navigator.canShare === "function"
      && navigator.canShare({ files: [sharePreview.file] })
    ) {
      try {
        await navigator.share({
          title: "KEYSMASH result",
          text,
          url: sharePreview.shareUrl,
          files: [sharePreview.file],
        });
        setCardStatus("shared");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          setCardStatus("idle");
          return;
        }
      }
    }
    if (typeof ClipboardItem === "function" && typeof navigator.clipboard?.write === "function") {
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": sharePreview.file })]);
        setCardStatus("image-copied");
        return;
      } catch {
        // Some browsers expose image clipboard APIs but block image writes.
      }
    }
    downloadResultCard(sharePreview.file);
    setCardStatus("saved");
  };
  const busy = cardStatus === "building" || cardStatus === "sharing";
  const openShareLabel = cardStatus === "building"
    ? "building card..."
    : cardStatus === "failed" && !sharePreview
      ? "try again"
      : "share result";
  const shareImageLabel = cardStatus === "sharing"
    ? "sharing..."
    : cardStatus === "shared"
      ? "shared!"
      : cardStatus === "image-copied"
        ? "image copied!"
        : "share image";
  const savePhotoLabel = cardStatus === "saved" ? "saved!" : "save photo";
  const copyLinkLabel = cardStatus === "link-copied" ? "link copied!" : "copy result link";

  return (
    <div className={styles.page}>
      <Confetti
        visible={theme === "playful"
          && !settings.reducedMotion
          && (result.isPersonalBest || result.metrics.accuracy >= 100)}
      />
      <p className={styles.srOnly} aria-live="polite">{summary}</p>
      {sharePreview ? (
        <dialog
          ref={dialogRef}
          className={styles.shareDialog}
          aria-labelledby="share-result-title"
          onCancel={(event) => {
            event.preventDefault();
            closeSharePreview();
          }}
          onClose={() => {
            setSharePreview(undefined);
            setCardStatus("idle");
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeSharePreview();
          }}
        >
          <div className={styles.shareDialogContent}>
            <header>
              <div>
                <span className={styles.eyebrow}>ready to send</span>
                <h2 id="share-result-title">Share your smash.</h2>
              </div>
              <button className={styles.closeShare} type="button" aria-label="Close share preview" onClick={closeSharePreview}>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </header>
            <div className={styles.sharePreview}>
              <Image
                src={sharePreview.imageUrl}
                width={1200}
                height={630}
                unoptimized
                alt={`KEYSMASH result card showing ${summary}`}
              />
            </div>
            <div className={styles.shareActions} aria-label="Share result actions">
              <button className={styles.shareImageButton} type="button" disabled={busy} onClick={() => void shareImage()}>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 15V3m0 0L7 8m5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>
                {shareImageLabel}
              </button>
              <button type="button" disabled={busy} onClick={savePhoto}>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12m0 0 5-5m-5 5-5-5M5 19h14" /></svg>
                {savePhotoLabel}
              </button>
              <button className={styles.copyLinkButton} type="button" disabled={busy} onClick={() => void copyResultLink()}>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.1 1.1M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.1-1.1" /></svg>
                {copyLinkLabel}
              </button>
            </div>
            <p>Anyone with the result link can view these score details. Keystrokes and account data stay private.</p>
            <span className={styles.srOnly} aria-live="polite">
              {cardStatus === "saved"
                ? "Result image saved."
                : cardStatus === "shared"
                  ? "Result card shared."
                  : cardStatus === "image-copied"
                    ? "Result image copied to the clipboard."
                    : cardStatus === "link-copied"
                      ? "Result link copied to the clipboard."
                      : cardStatus === "failed"
                        ? "The share action failed."
                        : ""}
            </span>
          </div>
        </dialog>
      ) : null}
      {stripVisible && !auth.user && auth.enabled ? (
        <aside className={styles.syncStrip} aria-label="Guest account notice">
          <span aria-hidden="true">↗</span>
          <p><strong>Keep this run.</strong> <button type="button" onClick={auth.openLogin}>Login to sync</button> your history and join the leaderboard.</p>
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
            <strong><CountUp value={result.metrics.wpm} reducedMotion={settings.reducedMotion} /></strong>
            <small>words per minute</small>
          </div>
          <div className={styles.secondaryScores}>
            <div><span>raw</span><strong><CountUp value={result.metrics.raw} reducedMotion={settings.reducedMotion} /></strong></div>
            <div><span>accuracy</span><strong><CountUp value={result.metrics.accuracy} decimals={1} suffix="%" reducedMotion={settings.reducedMotion} /></strong></div>
          </div>
        </section>
        <ResultChart result={result} />
      </div>

      <section className={styles.metrics} aria-label="Detailed results">
        <Metric label="consistency" value={<CountUp value={result.metrics.consistency} decimals={1} suffix="%" reducedMotion={settings.reducedMotion} />} />
        <Metric label="correct" value={result.counts.correct} />
        <Metric label="incorrect" value={result.counts.incorrect} />
        <Metric label="extra" value={result.counts.extra} />
        <Metric label="missed" value={result.counts.missed} />
        <Metric label="time" value={formatDuration(result.durationMs)} />
      </section>

      <div className={styles.bottomRow}>
        <p><strong>{storageMessage.title}</strong> {storageMessage.detail}</p>
        <div className={styles.actions}>
          <button
            className={styles.shareButton}
            type="button"
            disabled={busy}
            onClick={() => void openSharePreview()}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M12 15V3m0 0L7 8m5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
            </svg>
            {openShareLabel}
          </button>
          <Link className={styles.nextButton} href={nextHref} prefetch={false}>next test <kbd>tab</kbd></Link>
          <Link className={styles.repeatButton} href={repeatHref} prefetch={false}>↻ repeat same</Link>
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
    const load = async () => {
      const parameters = new URLSearchParams(window.location.search);
      const shareToken = parameters.get("share");
      if (shareToken !== null) {
        window.location.replace(`/share/${encodeURIComponent(shareToken)}`);
        return;
      }
      const id = parameters.get("test");
      const sessionResult = readSessionResult();
      try {
        const stored = id
          ? await localStore.getResult(id)
          : await localStore.getLatestResult();
        if (active) setState(stored || sessionResult
          ? { status: "ready", result: stored ?? sessionResult! }
          : { status: "missing" });
      } catch {
        if (active) setState(sessionResult
          ? { status: "ready", result: sessionResult }
          : { status: "missing" });
      }
    };
    void load();
    const reload = () => void load();
    window.addEventListener(resultsUpdatedEvent, reload);
    return () => {
      active = false;
      window.removeEventListener(resultsUpdatedEvent, reload);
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

export function SharedResultScreen({ token }: { token: string }) {
  const result = useMemo(() => decodeSharedResult(token), [token]);
  if (!result) {
    return (
      <div className={styles.sharedPage}>
        <SharedBrand />
        <div className={styles.messageCard}>
          <span className={styles.eyebrow}>bad result link</span>
          <h1>This share got scrambled.</h1>
          <p>Ask the sender for a fresh result link, or set your own score.</p>
          <Link className={styles.nextButton} href="/" prefetch={false}>take a test →</Link>
        </div>
      </div>
    );
  }
  return <SharedResultView result={result} />;
}
