"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { useTheme } from "@/components/theme/theme-provider";
import { themeCatalog } from "@/components/theme/theme-config";
import { useSettings } from "@/features/settings/settings-provider";

import styles from "./command-palette.module.css";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Command {
  label: string;
  group: string;
  run: () => void;
}

function fuzzyMatch(label: string, query: string) {
  let position = 0;
  const candidate = label.toLowerCase();
  for (const character of query) {
    position = candidate.indexOf(character, position);
    if (position === -1) return false;
    position += 1;
  }
  return true;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const { theme, setTheme, setVariant } = useTheme();
  const { settings, setSetting } = useSettings();
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const resultsRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const commands = useMemo<Command[]>(
    () => [
      { label: "Go to test", group: "Page", run: () => router.push("/") },
      { label: "Go to stats", group: "Page", run: () => router.push("/stats") },
      { label: "Go to settings", group: "Page", run: () => router.push("/settings") },
      { label: "Clear local data", group: "Data", run: () => router.push("/settings#clear-local-data") },
      { label: "Theme: neo-brutalism", group: "Theme", run: () => setTheme("brutal") },
      { label: "Theme: playful", group: "Theme", run: () => setTheme("playful") },
      ...themeCatalog[theme].map((name, index) => ({ label: `Color variant: ${name}`, group: "Theme", run: () => setVariant(index) })),
      ...([15, 30, 60, 120] as const).map((value) => ({ label: `Time ${value}s`, group: "Test", run: () => router.push(`/?mode=time&value=${value}&seed=1987031`) })),
      ...([10, 25, 50, 100] as const).map((value) => ({ label: `Words ${value}`, group: "Test", run: () => router.push(`/?mode=words&value=${value}&seed=1987031`) })),
      ...(["short", "medium", "long"] as const).map((value) => ({ label: `Quote: ${value}`, group: "Test", run: () => router.push(`/?mode=quote&value=${value}&seed=1987031`) })),
      { label: "Mode: zen", group: "Test", run: () => router.push("/?mode=zen&value=free&seed=1987031") },
      ...(["line", "block", "underline", "outline"] as const).map((value) => ({ label: `Caret: ${value}`, group: "Typing", run: () => setSetting("caretStyle", value) })),
      ...(["theme", "space", "jetbrains", "plex"] as const).map((value) => ({ label: `Typing font: ${value}`, group: "Typing", run: () => setSetting("typingFont", value) })),
      ...(["english-200", "english-1k", "code"] as const).map((value) => ({ label: `Word list: ${value}`, group: "Typing", run: () => setSetting("wordList", value) })),
      ...(["off", "letter", "word"] as const).map((value) => ({ label: `Stop on error: ${value}`, group: "Behavior", run: () => setSetting("stopOnError", value) })),
      ...(["theme", "thock", "bubble", "click"] as const).map((value) => ({ label: `Sound pack: ${value}`, group: "Sound", run: () => setSetting("soundPack", value) })),
      { label: "Font size: smaller", group: "Typing", run: () => setSetting("fontSize", settings.fontSize - 1) },
      { label: "Font size: larger", group: "Typing", run: () => setSetting("fontSize", settings.fontSize + 1) },
      { label: "Font size: reset", group: "Typing", run: () => setSetting("fontSize", 30) },
      { label: "Language: English", group: "Typing", run: () => router.push("/settings") },
      { label: "Toggle smooth caret", group: "Typing", run: () => setSetting("smoothCaret", !settings.smoothCaret) },
      { label: "Toggle punctuation", group: "Test", run: () => setSetting("punctuation", !settings.punctuation) },
      { label: "Toggle numbers", group: "Test", run: () => setSetting("numbers", !settings.numbers) },
      { label: "Toggle quick restart", group: "Behavior", run: () => setSetting("quickRestart", !settings.quickRestart) },
      { label: "Toggle blind mode", group: "Behavior", run: () => setSetting("blindMode", !settings.blindMode) },
      { label: "Toggle confidence mode", group: "Behavior", run: () => setSetting("confidenceMode", !settings.confidenceMode) },
      { label: "Toggle freedom mode", group: "Behavior", run: () => setSetting("freedomMode", !settings.freedomMode) },
      { label: "Toggle tape mode", group: "Behavior", run: () => setSetting("tapeMode", !settings.tapeMode) },
      { label: "Toggle live WPM and accuracy", group: "Behavior", run: () => setSetting("hideLiveStats", !settings.hideLiveStats) },
      { label: "Toggle reduced motion", group: "Behavior", run: () => setSetting("reducedMotion", !settings.reducedMotion) },
      { label: "Toggle key sounds", group: "Sound", run: () => setSetting("sound", !settings.sound) },
    ],
    [router, setSetting, setTheme, setVariant, settings, theme],
  );

  const matches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return normalized
      ? commands.filter((command) => fuzzyMatch(command.label, normalized))
      : commands;
  }, [commands, query]);

  useEffect(() => {
    if (!open) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => {
      setQuery("");
      setActiveIndex(0);
      inputRef.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open || matches.length === 0) return;
    const activeOption = resultsRef.current?.querySelector<HTMLElement>(
      `[data-command-index="${activeIndex}"]`,
    );
    activeOption?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, matches, open]);

  function run(command: Command | undefined) {
    if (!command) return;
    command.run();
    onOpenChange(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      run(matches[activeIndex]);
    }
  }

  function trapDialogFocus(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Tab") return;
    const focusable = Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>("input, button:not([disabled])") ?? [],
    );
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  if (!open) return null;

  return (
    <div className={styles.layer}>
      <button
        className={styles.backdrop}
        type="button"
        aria-label="Close command palette"
        onClick={() => onOpenChange(false)}
      />
      <section ref={dialogRef} className={styles.dialog} role="dialog" aria-modal="true" aria-label="Command palette" onKeyDown={trapDialogFocus}>
        <label className={styles.searchLabel}>
          <span className={styles.searchIcon}>⌕</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or setting..."
            aria-controls="command-results"
            aria-activedescendant={
              matches.length > 0 ? `command-option-${activeIndex}` : undefined
            }
          />
          <kbd>esc</kbd>
        </label>
        <ul ref={resultsRef} className={styles.results} id="command-results" role="listbox">
          {matches.map((command, index) => (
            <li key={command.label}>
              <button
                id={`command-option-${index}`}
                data-command-index={index}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? styles.active : undefined}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => run(command)}
              >
                <span>{command.label}</span>
                <small>{command.group}</small>
              </button>
            </li>
          ))}
          {matches.length === 0 ? <li className={styles.empty}>No matching command</li> : null}
        </ul>
        <footer className={styles.help}><span>↑↓ move</span><span>enter select</span><span>esc close</span></footer>
      </section>
    </div>
  );
}
