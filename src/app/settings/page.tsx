"use client";

import { getVariantNames, useTheme } from "@/components/theme/theme-provider";

import styles from "./settings.module.css";

export default function SettingsPage() {
  const { theme, variant, setTheme, setVariant } = useTheme();
  const variants = getVariantNames(theme);

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}><h1>Settings</h1><span>changes save on this device</span></header>
      <section className={styles.section}>
        <h2>Theme</h2>
        <div className={styles.panel}>
          <div className={styles.row}><div><b>Style</b><span>Switches live without changing layout.</span></div><div className={styles.choice}><button className={theme === "brutal" ? styles.selected : undefined} type="button" onClick={() => setTheme("brutal")}>Brutal</button><button className={theme === "playful" ? styles.selected : undefined} type="button" onClick={() => setTheme("playful")}>Playful</button></div></div>
          <div className={styles.row}><div><b>Color variant</b><span>{variants[variant]}</span></div><div className={styles.swatches}>{variants.map((name, index) => <button key={name} className={`${styles.swatch} ${variant === index ? styles.current : ""}`} data-swatch={`${theme}-${index}`} type="button" aria-label={name} title={name} onClick={() => setVariant(index)} />)}</div></div>
        </div>
      </section>
      <section className={styles.section}>
        <h2>Typing</h2>
        <div className={styles.panel}>
          <div className={styles.row}><div><b>Caret style</b><span>More controls arrive in milestone e.</span></div><div className={styles.choice}><button type="button">line</button><button className={styles.selected} type="button">block</button><button type="button">underline</button><button type="button">outline</button></div></div>
          <div className={styles.row}><div><b>Word list</b><span>Original KEYSMASH lists arrive with the engine.</span></div><div className={styles.choice}><button className={styles.selected} type="button">english 200</button><button type="button">english 1k</button><button type="button">code</button></div></div>
        </div>
      </section>
      <p className={styles.milestoneNote}>This milestone wires theme persistence only. The remaining controls stay visual until their behavior milestones.</p>
    </div>
  );
}
