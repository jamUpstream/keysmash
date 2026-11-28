import type { Metadata } from "next";

import styles from "./stats.module.css";

export const metadata: Metadata = { title: "Stats" };

const personalBests = [
  ["time 15", "—"], ["time 30", "—"], ["time 60", "—"], ["words 25", "—"],
] as const;

export default function StatsPage() {
  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}><h1>Your stats</h1><span>saved on this device only</span></header>
      <section className={styles.pbGrid} aria-label="Personal bests">
        {personalBests.map(([label, value]) => <article className={styles.card} key={label}><small>{label}</small><b>{value}</b><span>not played yet</span></article>)}
      </section>
      <div className={styles.grid}>
        <section className={`${styles.panel} ${styles.trend}`}><h2>Last 10 tests</h2><div className={styles.emptyChart}><span>Your trend will appear after your first test.</span></div></section>
        <section className={styles.panel}><h2>All time</h2><dl className={styles.totals}><div><dt>time typed</dt><dd>0m</dd></div><div><dt>completed</dt><dd>0</dd></div><div><dt>started</dt><dd>0</dd></div><div><dt>avg last 10</dt><dd>—</dd></div></dl></section>
      </div>
      <section className={styles.history}><div><h2>History</h2><span>Results saved locally will appear here.</span></div><div className={styles.filters}><button className={styles.selected} type="button">all</button><button type="button">time</button><button type="button">words</button><button type="button">quote</button></div></section>
    </div>
  );
}
