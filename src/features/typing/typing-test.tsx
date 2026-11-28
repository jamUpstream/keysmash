"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useRouter } from "next/navigation";

import {
  createTypingEngine,
  type EngineCommand,
  type EngineSnapshot,
  type TypingEngine,
} from "@/core/engine";
import { generateTarget } from "@/core/generation";
import { localStore } from "@/data/local/local-store";
import type { TypingResult } from "@/data/types";
import {
  createResultDraft,
  sessionResultKey,
} from "@/features/results/result-factory";

import { commandFromKeyboard, commandsFromText } from "./keyboard";
import styles from "./typing-test.module.css";

type TestMode = "time" | "words";
type CaretStyle = "line" | "block" | "underline" | "outline";

interface Selection {
  mode: TestMode;
  value: number;
}

const timeOptions = [15, 30, 60, 120] as const;
const wordOptions = [10, 25, 50, 100] as const;
const initialSeed = 1_987_031;
const caretStyle: CaretStyle = "block";

function createSession(selection: Selection, seed: number) {
  const targetCount =
    selection.mode === "time" ? Math.max(120, selection.value * 6) : selection.value;
  const targetWords = generateTarget({
    list: "english-200",
    count: targetCount,
    seed,
  });
  const shared = {
    seed,
    freedomMode: false,
    confidenceMode: false,
    stopOnError: "off" as const,
  };

  return createTypingEngine({
    config:
      selection.mode === "time"
        ? { mode: "time", durationSeconds: selection.value, ...shared }
        : { mode: "words", wordCount: selection.value, ...shared },
    targetWords,
  });
}

function useEngineSnapshot(engine: TypingEngine) {
  const subscribe = useCallback(
    (listener: () => void) => engine.subscribe(listener),
    [engine],
  );
  const getSnapshot = useCallback(() => engine.getSnapshot(), [engine]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

interface WordProps {
  index: number;
  target: string;
  typed: string;
  status: EngineSnapshot["words"][number]["status"];
  active: boolean;
}

const TypingWord = memo(function TypingWord({
  index,
  target,
  typed,
  status,
  active,
}: WordProps) {
  const targetCharacters = Array.from(target);
  const typedCharacters = Array.from(typed);
  const caretIndex = typedCharacters.length;

  return (
    <span className={styles.word} data-word-index={index}>
      {targetCharacters.map((expected, characterIndex) => {
        const entered = typedCharacters[characterIndex];
        const missed = status === "incorrect" && entered === undefined;
        const characterClass =
          entered === undefined
            ? missed
              ? styles.missed
              : styles.pendingCharacter
            : entered === expected
              ? styles.correct
              : styles.incorrect;
        return (
          <span key={`${expected}-${characterIndex}`}>
            {active && caretIndex === characterIndex ? (
              <i className={styles.caret} data-style={caretStyle} />
            ) : null}
            <span className={characterClass}>{entered ?? expected}</span>
          </span>
        );
      })}
      {typedCharacters.slice(targetCharacters.length).map((character, extraIndex) => (
        <span key={`extra-${extraIndex}`}>
          {active && caretIndex === targetCharacters.length + extraIndex ? (
            <i className={styles.caret} data-style={caretStyle} />
          ) : null}
          <span className={styles.extra}>{character}</span>
        </span>
      ))}
      {active && caretIndex >= Math.max(targetCharacters.length, typedCharacters.length) ? (
        <i className={styles.caret} data-style={caretStyle} />
      ) : null}
    </span>
  );
});

function now() {
  return performance.now();
}

export function TypingTest() {
  const router = useRouter();
  const [selection, setSelection] = useState<Selection>({ mode: "time", value: 30 });
  const seedRef = useRef(initialSeed);
  const [engine, setEngine] = useState(() => createSession(selection, initialSeed));
  const [focusLost, setFocusLost] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const composingRef = useRef(false);
  const savedCompletionRef = useRef(new WeakMap<TypingEngine, number>());
  const snapshot = useEngineSnapshot(engine);
  const accessibleTarget = useMemo(
    () => snapshot.targetWords.join(" "),
    [snapshot.targetWords],
  );
  const visibleStart = Math.max(0, snapshot.currentWordIndex - 30);
  const visibleWords = snapshot.words.slice(visibleStart, visibleStart + 100);

  const focusInput = useCallback(() => {
    inputRef.current?.focus({ preventScroll: true });
    setFocusLost(false);
  }, []);

  const applySession = useCallback((nextSelection: Selection, seed: number) => {
    seedRef.current = seed;
    setEngine(createSession(nextSelection, seed));
    setSelection(nextSelection);
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }, []);

  const replaceSession = useCallback(
    (nextSelection: Selection) => {
      window.history.replaceState({}, "", "/");
      applySession(nextSelection, (seedRef.current + 1) >>> 0);
    },
    [applySession],
  );

  const saveFinishedSession = useCallback(
    (finishedEngine: TypingEngine, finishedSnapshot: EngineSnapshot) => {
      const completion = finishedSnapshot.finishedAt;
      if (
        completion === null ||
        savedCompletionRef.current.get(finishedEngine) === completion
      ) {
        return;
      }
      savedCompletionRef.current.set(finishedEngine, completion);

      void (async () => {
        const draft = createResultDraft(
          finishedSnapshot,
          crypto.randomUUID(),
          new Date(),
        );
        let result: TypingResult;
        try {
          result = await localStore.saveResult(draft);
        } catch {
          result = { ...draft, isPersonalBest: false };
        }
        sessionStorage.setItem(sessionResultKey, JSON.stringify(result));
        router.push(`/results?test=${encodeURIComponent(result.id)}`);
      })();
    },
    [router],
  );

  const dispatchCommand = useCallback(
    (command: EngineCommand) => {
      const nextSnapshot = engine.dispatch(command);
      if (nextSnapshot.status === "finished") {
        saveFinishedSession(engine, nextSnapshot);
      }
      return nextSnapshot;
    },
    [engine, saveFinishedSession],
  );

  const dispatchText = useCallback(
    (text: string) => {
      for (const command of commandsFromText(text, now)) dispatchCommand(command);
    },
    [dispatchCommand],
  );

  useEffect(() => {
    const parameters = new URLSearchParams(window.location.search);
    const mode = parameters.get("mode");
    const value = Number(parameters.get("value"));
    const seed = Number(parameters.get("seed"));
    const validValue =
      mode === "time"
        ? timeOptions.includes(value as (typeof timeOptions)[number])
        : mode === "words" &&
          wordOptions.includes(value as (typeof wordOptions)[number]);
    if (
      (mode === "time" || mode === "words") &&
      validValue &&
      Number.isSafeInteger(seed) &&
      seed >= 0
    ) {
      const frame = requestAnimationFrame(() => {
        applySession({ mode, value }, seed >>> 0);
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [applySession]);

  useEffect(() => {
    const frame = requestAnimationFrame(focusInput);
    return () => cancelAnimationFrame(frame);
  }, [engine, focusInput]);

  useEffect(() => {
    if (snapshot.status !== "running") return;
    const interval = window.setInterval(
      () => dispatchCommand({ type: "tick", at: now() }),
      100,
    );
    return () => window.clearInterval(interval);
  }, [dispatchCommand, snapshot.status]);

  useEffect(() => {
    const root = document.documentElement;
    const active = snapshot.status === "running";
    root.dataset.typing = String(active);
    if (!active) delete root.dataset.chromeAwake;

    let sleepTimer = 0;
    const wakeChrome = () => {
      root.dataset.chromeAwake = "true";
      window.clearTimeout(sleepTimer);
      sleepTimer = window.setTimeout(() => delete root.dataset.chromeAwake, 1_200);
    };
    if (active) window.addEventListener("mousemove", wakeChrome, { passive: true });

    return () => {
      window.removeEventListener("mousemove", wakeChrome);
      window.clearTimeout(sleepTimer);
      delete root.dataset.typing;
      delete root.dataset.chromeAwake;
    };
  }, [snapshot.status]);

  useEffect(() => {
    const handleWindowBlur = () => setFocusLost(true);
    window.addEventListener("blur", handleWindowBlur);
    return () => window.removeEventListener("blur", handleWindowBlur);
  }, []);

  useEffect(() => {
    function recoverTypingFocus(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented || document.activeElement === inputRef.current) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest("input, textarea, button, a, [contenteditable='true']")
      ) {
        return;
      }

      const command = commandFromKeyboard(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          isComposing: event.isComposing,
        },
        now(),
      );
      if (!command || command.type === "restart") return;
      event.preventDefault();
      focusInput();
      dispatchCommand(command);
    }

    window.addEventListener("keydown", recoverTypingFocus);
    return () => window.removeEventListener("keydown", recoverTypingFocus);
  }, [dispatchCommand, focusInput]);

  useEffect(() => {
    let frame = 0;
    const alignActiveWord = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const track = trackRef.current;
        const activeWord = track?.querySelector<HTMLElement>(
          `[data-word-index="${snapshot.currentWordIndex}"]`,
        );
        if (!track || !activeWord) return;
        const lineHeight = Number.parseFloat(getComputedStyle(track).lineHeight);
        const offset = Math.max(0, activeWord.offsetTop - lineHeight * 2);
        track.style.setProperty("--words-shift", `${-offset}px`);
      });
    };
    alignActiveWord();
    window.addEventListener("resize", alignActiveWord);
    return () => {
      window.removeEventListener("resize", alignActiveWord);
      cancelAnimationFrame(frame);
    };
  }, [snapshot.currentInput, snapshot.currentWordIndex]);

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const command = commandFromKeyboard(
      {
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        isComposing: event.nativeEvent.isComposing,
      },
      now(),
    );
    if (!command) return;
    event.preventDefault();
    dispatchCommand(command);
  }

  function handleInput(event: FormEvent<HTMLTextAreaElement>) {
    if (composingRef.current) return;
    const value = event.currentTarget.value;
    event.currentTarget.value = "";
    if (value) dispatchText(value);
  }

  function handleBeforeInput(event: FormEvent<HTMLTextAreaElement>) {
    const inputEvent = event.nativeEvent as InputEvent;
    if (inputEvent.inputType !== "deleteContentBackward" || composingRef.current) return;
    event.preventDefault();
    dispatchCommand({ type: "backspace", at: now() });
  }

  function handleStagePointerDown(event: PointerEvent<HTMLElement>) {
    if (!(event.target as HTMLElement).closest("button")) focusInput();
  }

  const modeOptions = selection.mode === "time" ? timeOptions : wordOptions;
  const elapsedRatio =
    selection.mode === "time"
      ? snapshot.elapsedMs / (selection.value * 1_000)
      : snapshot.status === "finished"
        ? 1
        : snapshot.currentWordIndex / selection.value;
  const progress = Math.min(100, Math.max(0, elapsedRatio * 100));
  const counter =
    selection.mode === "time"
      ? Math.max(0, Math.ceil(selection.value - snapshot.elapsedMs / 1_000))
      : snapshot.status === "finished"
        ? 0
        : selection.value - snapshot.currentWordIndex;
  const statusLabel =
    snapshot.status === "idle"
      ? "start typing"
      : snapshot.status === "running"
        ? "typing"
        : "test complete";

  return (
    <div className={styles.page}>
      <p className={styles.mobileNotice}>
        KEYSMASH works here, but a physical keyboard gives the intended test experience.
      </p>
      <div className={styles.modeRow} aria-label="Test configuration">
        <div className={styles.segment}>
          <button type="button" disabled title="Available in milestone E">
            @ punctuation
          </button>
          <button type="button" disabled title="Available in milestone E">
            # numbers
          </button>
        </div>
        <div className={styles.segment}>
          {(["time", "words"] as const).map((mode) => (
            <button
              className={selection.mode === mode ? styles.selected : undefined}
              type="button"
              aria-pressed={selection.mode === mode}
              key={mode}
              onClick={() =>
                replaceSession({ mode, value: mode === "time" ? 30 : 25 })
              }
            >
              {mode}
            </button>
          ))}
          <button type="button" disabled title="Available in milestone E">quote</button>
          <button type="button" disabled title="Available in milestone E">zen</button>
        </div>
        <div className={styles.segment}>
          {modeOptions.map((value) => (
            <button
              className={selection.value === value ? styles.selected : undefined}
              type="button"
              aria-pressed={selection.value === value}
              key={value}
              onClick={() => replaceSession({ ...selection, value })}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <section
        className={styles.stage}
        aria-labelledby="typing-test-title"
        onPointerDown={handleStagePointerDown}
      >
        <h1 id="typing-test-title" className={styles.srOnly}>Typing test</h1>
        <textarea
          ref={inputRef}
          className={styles.typingInput}
          aria-label="Typing input"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onBeforeInput={handleBeforeInput}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={(event) => {
            composingRef.current = false;
            event.currentTarget.value = "";
            dispatchText(event.data);
          }}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocusLost(false)}
        />

        <div className={styles.liveRow}>
          <div className={styles.counterBlock}>
            <strong className={styles.counter}>{counter}</strong>
            <span>{selection.mode === "time" ? "seconds" : "words left"}</span>
          </div>
          <div className={styles.liveStat}>
            <b>{Math.round(snapshot.metrics.wpm)}</b><span>wpm</span>
          </div>
          <div className={styles.liveStat}>
            <b>{Math.round(snapshot.metrics.accuracy)}</b><span>acc %</span>
          </div>
          <span className={styles.startBadge} data-status={snapshot.status}>{statusLabel}</span>
        </div>

        <div
          className={styles.wordsViewport}
          role="group"
          aria-label={accessibleTarget}
        >
          <div ref={trackRef} className={styles.wordsTrack} aria-hidden="true">
            {visibleWords.map((word, visibleIndex) => {
              const index = visibleStart + visibleIndex;
              return (
                <TypingWord
                  key={`${snapshot.config.seed}-${index}`}
                  index={index}
                  target={word.target}
                  typed={word.typed}
                  status={word.status}
                  active={
                    index === snapshot.currentWordIndex &&
                    snapshot.status !== "finished"
                  }
                />
              );
            })}
          </div>
          {focusLost ? (
            <button className={styles.focusOverlay} type="button" onClick={focusInput}>
              click to focus
            </button>
          ) : null}
        </div>

        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Test progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <i style={{ width: `${progress}%` }} />
        </div>
        <div className={styles.hints}>
          <span><kbd>tab</kbd> restart</span>
          <span><kbd>esc</kbd> commands</span>
          <span><kbd>space</kbd> next word</span>
          <span><kbd>ctrl</kbd> + <kbd>backspace</kbd> delete word</span>
        </div>
      </section>
    </div>
  );
}
