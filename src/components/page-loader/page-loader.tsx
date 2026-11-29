"use client";

import { useEffect, useState } from "react";

import styles from "./page-loader.module.css";

export function PageLoader() {
  const [leaving, setLeaving] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minimumDisplay = reducedMotion ? 180 : 520;
    let removeTimer = 0;
    const leaveTimer = window.setTimeout(() => {
      setLeaving(true);
      removeTimer = window.setTimeout(
        () => setVisible(false),
        reducedMotion ? 0 : 180,
      );
    }, Math.max(0, minimumDisplay - performance.now()));

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      id="keysmash-loader"
      className={styles.overlay}
      data-leaving={leaving || undefined}
      role="status"
      aria-live="polite"
      aria-label="Loading KEYSMASH"
    >
      <div className={styles.brutal}>
        <div className={styles.brutalBrand} aria-hidden="true">
          <span className={styles.brutalKey}>K</span>
          <strong>KEY<span>SMASH</span></strong>
        </div>
        <div className={styles.brutalTrack} aria-hidden="true">
          <i /><i /><i /><i />
        </div>
        <small>LOADING WORDS...</small>
      </div>

      <div className={styles.playful}>
        <span className={styles.sparkLeft} aria-hidden="true">✦</span>
        <span className={styles.sparkRight} aria-hidden="true">✦</span>
        <div className={styles.playfulBrand} aria-hidden="true">
          <span className={styles.playfulKey}>K</span>
          <strong>KEY<span>SMASH</span></strong>
        </div>
        <div className={styles.bubbles} aria-hidden="true">
          <i /><i /><i />
        </div>
        <small>warming up the keys</small>
      </div>
    </div>
  );
}
