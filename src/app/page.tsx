import styles from "./page.module.css";

const words = [
  "small", "steps", "every", "day", "beat", "giant", "leaps", "once", "a", "year",
  "practice", "turns", "repetition", "into", "rhythm", "and", "rhythm", "becomes", "speed",
  "when", "you", "stop", "forcing", "every", "key", "and", "let", "your", "hands", "learn", "the", "map",
];

export default function TestPage() {
  return (
    <div className={styles.page}>
      <div className={styles.mobileNotice}>KEYSMASH works here, but a physical keyboard gives the intended test experience.</div>
      <div className={styles.modeRow} aria-label="Test configuration preview">
        <div className={styles.segment}><button type="button">@ punctuation</button><button type="button"># numbers</button></div>
        <div className={styles.segment}><button className={styles.selected} type="button">time</button><button type="button">words</button><button type="button">quote</button><button type="button">zen</button></div>
        <div className={styles.segment}><button type="button">15</button><button className={styles.selected} type="button">30</button><button type="button">60</button><button type="button">120</button></div>
      </div>
      <section className={styles.stage} aria-labelledby="typing-preview-title">
        <h1 id="typing-preview-title" className={styles.srOnly}>Typing test preview</h1>
        <div className={styles.liveRow}>
          <strong className={styles.time}>30</strong>
          <div className={styles.liveStat}><b>0</b><span>wpm</span></div>
          <div className={styles.liveStat}><b>100</b><span>acc %</span></div>
          <span className={styles.startBadge}>start typing</span>
        </div>
        <div className={styles.words} aria-label={words.join(" ")}>
          {words.map((word, index) => (
            <span className={styles.word} key={`${word}-${index}`}>{word}</span>
          ))}
          <span className={styles.caret} aria-hidden="true" />
        </div>
        <div className={styles.progress} aria-hidden="true"><i /></div>
        <div className={styles.hints}>
          <span><kbd>tab</kbd> restart</span>
          <span><kbd>esc</kbd> commands</span>
          <span><kbd>shift</kbd> + <kbd>enter</kbd> finish quote or zen</span>
          <span><kbd>ctrl</kbd> + <kbd>backspace</kbd> delete word</span>
        </div>
      </section>
    </div>
  );
}
