import styles from "./page-loader.module.css";

export function PageLoader() {
  return (
    <div
      id="keysmash-loader"
      className={styles.overlay}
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
