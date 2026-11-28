"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { useTheme } from "@/components/theme/theme-provider";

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

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const commands = useMemo<Command[]>(
    () => [
      { label: "Go to test", group: "Page", run: () => router.push("/") },
      { label: "Go to stats", group: "Page", run: () => router.push("/stats") },
      { label: "Go to settings", group: "Page", run: () => router.push("/settings") },
      { label: "Theme: neo-brutalism", group: "Theme", run: () => setTheme("brutal") },
      { label: "Theme: playful", group: "Theme", run: () => setTheme("playful") },
    ],
    [router, setTheme],
  );

  const matches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return normalized
      ? commands.filter((command) => command.label.toLowerCase().includes(normalized))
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

  if (!open) return null;

  return (
    <div className={styles.layer}>
      <button
        className={styles.backdrop}
        type="button"
        aria-label="Close command palette"
        onClick={() => onOpenChange(false)}
      />
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-label="Command palette">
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
          />
          <kbd>esc</kbd>
        </label>
        <ul className={styles.results} id="command-results" role="listbox">
          {matches.map((command, index) => (
            <li key={command.label}>
              <button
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
