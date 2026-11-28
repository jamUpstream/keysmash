"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { getVariantNames, useTheme } from "@/components/theme/theme-provider";
import { appearanceStorageKey } from "@/components/theme/theme-config";
import { localStore } from "@/data/local/local-store";
import { clearTestsStarted } from "@/data/local/session-stats";
import { sessionResultKey } from "@/features/results/result-factory";
import { settingsStorageKey, type AppSettings } from "@/features/settings/settings-config";
import { useSettings } from "@/features/settings/settings-provider";

import styles from "./settings.module.css";

function Row({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  return <div className={styles.row}><div><b>{title}</b>{detail ? <span>{detail}</span> : null}</div>{children}</div>;
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return <button className={styles.switch} type="button" role="switch" aria-label={label} aria-checked={checked} data-on={checked} onClick={onChange} />;
}

export default function SettingsPage() {
  const { theme, variant, setTheme, setVariant } = useTheme();
  const { settings, setSetting, resetSettings } = useSettings();
  const variants = getVariantNames(theme);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (window.location.hash === "#clear-local-data") dialogRef.current?.showModal();
  }, []);

  function selected<Key extends keyof AppSettings>(key: Key, value: AppSettings[Key]) {
    return settings[key] === value ? styles.selected : undefined;
  }

  async function clearLocalData() {
    try {
      await localStore.clear();
      localStorage.removeItem(settingsStorageKey);
      localStorage.removeItem(appearanceStorageKey);
      localStorage.removeItem("keysmash.sync-strip-dismissed");
      clearTestsStarted();
      sessionStorage.removeItem(sessionResultKey);
      resetSettings();
      setTheme("brutal");
      dialogRef.current?.close();
      setStatus("Local results and settings cleared.");
    } catch {
      dialogRef.current?.close();
      setStatus("Local data could not be cleared. Try again.");
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}><h1>Settings</h1><span>changes save on this device</span></header>

      <section className={styles.section}>
        <h2>Theme</h2>
        <div className={styles.panel}>
          <Row title="Style" detail="Switches live without changing layout.">
            <div className={styles.choice}><button className={theme === "brutal" ? styles.selected : undefined} type="button" onClick={() => setTheme("brutal")}>Brutal</button><button className={theme === "playful" ? styles.selected : undefined} type="button" onClick={() => setTheme("playful")}>Playful</button></div>
          </Row>
          <Row title="Color variant" detail={variants[variant]}>
            <div className={styles.swatches}>{variants.map((name, index) => <button key={name} className={`${styles.swatch} ${variant === index ? styles.current : ""}`} data-swatch={`${theme}-${index}`} type="button" aria-label={name} title={name} onClick={() => setVariant(index)} />)}</div>
          </Row>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Typing</h2>
        <div className={styles.panel}>
          <Row title="Caret style"><div className={styles.choice}>{(["line", "block", "underline", "outline"] as const).map((value) => <button key={value} className={selected("caretStyle", value)} type="button" onClick={() => setSetting("caretStyle", value)}>{value}</button>)}</div></Row>
          <Row title="Smooth caret" detail="Uses a quick positional transition."><Switch label="Smooth caret" checked={settings.smoothCaret} onChange={() => setSetting("smoothCaret", !settings.smoothCaret)} /></Row>
          <Row title="Font size" detail={`${settings.fontSize}px`}><input className={styles.range} type="range" min="22" max="44" step="1" value={settings.fontSize} aria-label="Typing font size" onChange={(event) => setSetting("fontSize", Number(event.target.value))} /></Row>
          <Row title="Typing font"><div className={styles.choice}>{(["theme", "space", "jetbrains", "plex"] as const).map((value) => <button key={value} className={selected("typingFont", value)} type="button" onClick={() => setSetting("typingFont", value)}>{value}</button>)}</div></Row>
          <Row title="Language" detail="More original language lists can be added later."><div className={styles.choice}><button className={styles.selected} type="button" disabled title="English is the available language">English</button></div></Row>
          <Row title="Word list"><div className={styles.choice}>{(["english-200", "english-1k", "code"] as const).map((value) => <button key={value} className={selected("wordList", value)} type="button" onClick={() => setSetting("wordList", value)}>{value.replace("english-", "english ")}</button>)}</div></Row>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Behavior</h2>
        <div className={styles.panel}>
          <Row title="Quick restart" detail="Tab alone restarts the current target."><Switch label="Quick restart" checked={settings.quickRestart} onChange={() => setSetting("quickRestart", !settings.quickRestart)} /></Row>
          <Row title="Blind mode" detail="Hides error styling while you type."><Switch label="Blind mode" checked={settings.blindMode} onChange={() => setSetting("blindMode", !settings.blindMode)} /></Row>
          <Row title="Stop on error"><div className={styles.choice}>{(["off", "letter", "word"] as const).map((value) => <button key={value} className={selected("stopOnError", value)} type="button" onClick={() => setSetting("stopOnError", value)}>{value}</button>)}</div></Row>
          <Row title="Confidence mode" detail="Disables backspace during a test."><Switch label="Confidence mode" checked={settings.confidenceMode} onChange={() => setSetting("confidenceMode", !settings.confidenceMode)} /></Row>
          <Row title="Freedom mode" detail="Allows reopening completed correct words."><Switch label="Freedom mode" checked={settings.freedomMode} onChange={() => setSetting("freedomMode", !settings.freedomMode)} /></Row>
          <Row title="Tape mode" detail="Keeps one horizontal scrolling line."><Switch label="Tape mode" checked={settings.tapeMode} onChange={() => setSetting("tapeMode", !settings.tapeMode)} /></Row>
          <Row title="Hide live WPM and accuracy"><Switch label="Hide live stats" checked={settings.hideLiveStats} onChange={() => setSetting("hideLiveStats", !settings.hideLiveStats)} /></Row>
          <Row title="Reduced motion" detail="Stops shakes, pops, springs, and celebrations."><Switch label="Reduced motion" checked={settings.reducedMotion} onChange={() => setSetting("reducedMotion", !settings.reducedMotion)} /></Row>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Sound</h2>
        <div className={styles.panel}>
          <Row title="Key sounds" detail="Generated with WebAudio. No audio files."><Switch label="Key sounds" checked={settings.sound} onChange={() => setSetting("sound", !settings.sound)} /></Row>
          <Row title="Sound pack" detail="Theme follows thock in brutal and bubble in playful."><div className={styles.choice}>{(["theme", "thock", "bubble", "click"] as const).map((value) => <button key={value} className={selected("soundPack", value)} type="button" onClick={() => setSetting("soundPack", value)}>{value}</button>)}</div></Row>
        </div>
      </section>

      <section className={styles.section} id="data">
        <h2>Data</h2>
        <div className={styles.panel}><Row title="Clear local data" detail="Deletes guest results and settings from this browser."><button className={styles.dangerButton} type="button" onClick={() => dialogRef.current?.showModal()}>Clear local data</button></Row></div>
        <p className={styles.status} role="status">{status}</p>
      </section>

      <dialog ref={dialogRef} className={styles.confirmDialog} aria-labelledby="clear-data-title">
        <span className={styles.dialogSticker}>hold up</span>
        <h2 id="clear-data-title">Clear local data?</h2>
        <p>This removes saved guest results and every setting on this device. Future synced account data will stay untouched.</p>
        <div><button className={styles.dangerButton} type="button" onClick={() => void clearLocalData()}>Yes, clear it</button><button type="button" onClick={() => dialogRef.current?.close()}>Cancel</button></div>
      </dialog>
    </div>
  );
}
