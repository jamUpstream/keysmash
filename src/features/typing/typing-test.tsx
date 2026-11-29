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

import { useTheme } from "@/components/theme/theme-provider";
import {
  createTypingEngine,
  type EngineCommand,
  type EngineSnapshot,
  type TypingEngine,
} from "@/core/engine";
import {
  generateTarget,
  quoteToTarget,
  selectQuote,
} from "@/core/generation";
import type { QuoteLength } from "@/core/word-lists/quotes";
import { localStore } from "@/data/local/local-store";
import { queueResultForCurrentUser } from "@/data/remote/sync";
import { recordTestStarted } from "@/data/local/session-stats";
import type { KeystrokeEntry, TypingResult } from "@/data/types";
import {
  createResultDraft,
  sessionResultKey,
} from "@/features/results/result-factory";
import type { AppSettings, CaretStyle } from "@/features/settings/settings-config";
import { useSettings } from "@/features/settings/settings-provider";

import { commandFromKeyboard, commandsFromText } from "./keyboard";
import { playTypingSound } from "./typing-sound";
import styles from "./typing-test.module.css";

type Selection =
  | { mode: "time"; value: number }
  | { mode: "words"; value: number }
  | { mode: "quote"; value: QuoteLength }
  | { mode: "zen"; value: "free" };

const timeOptions = [15, 30, 60, 120] as const;
const wordOptions = [10, 25, 50, 100] as const;
const quoteOptions: readonly QuoteLength[] = ["short", "medium", "long"];
const initialSeed = 1_987_031;
const visitSeedKey = "keysmash.visit-seed";

function createVisitSeed() {
  const stored = sessionStorage.getItem(visitSeedKey);
  const previous = stored === null ? null : Number(stored);
  const value = new Uint32Array(1);
  let seed = 0;
  do {
    crypto.getRandomValues(value);
    seed = value[0] ?? 0;
  } while (seed === previous);
  sessionStorage.setItem(visitSeedKey, String(seed));
  return seed;
}

function createSession(selection: Selection, seed: number, settings: AppSettings) {
  const shared = {
    seed,
    freedomMode: settings.freedomMode,
    confidenceMode: settings.confidenceMode,
    stopOnError: settings.stopOnError,
    wordList: settings.wordList,
    punctuation: settings.punctuation,
    numbers: settings.numbers,
  };

  if (selection.mode === "quote") {
    const quote = selectQuote(selection.value, seed);
    return createTypingEngine({
      config: { mode: "quote", quoteId: quote.id, ...shared },
      targetWords: quoteToTarget(quote),
    });
  }
  if (selection.mode === "zen") {
    return createTypingEngine({ config: { mode: "zen", ...shared } });
  }

  const targetCount = selection.mode === "time"
    ? Math.max(120, selection.value * 6)
    : selection.value;
  const targetWords = generateTarget({
    list: settings.wordList,
    count: targetCount,
    seed,
    punctuation: settings.punctuation,
    numbers: settings.numbers,
  });
  return createTypingEngine({
    config: selection.mode === "time"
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
  caretStyle: CaretStyle;
  smoothCaret: boolean;
  blinkingCaret: boolean;
}

const TypingWord = memo(function TypingWord({
  index,
  target,
  typed,
  status,
  active,
  caretStyle,
  smoothCaret,
  blinkingCaret,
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
              <i className={`${styles.caret} ${smoothCaret ? styles.smoothCaret : ""}`} data-style={caretStyle} data-blinking={blinkingCaret || undefined} />
            ) : null}
            <span className={characterClass}>{entered ?? expected}</span>
          </span>
        );
      })}
      {typedCharacters.slice(targetCharacters.length).map((character, extraIndex) => (
        <span key={`extra-${extraIndex}`}>
          {active && caretIndex === targetCharacters.length + extraIndex ? (
            <i className={`${styles.caret} ${smoothCaret ? styles.smoothCaret : ""}`} data-style={caretStyle} data-blinking={blinkingCaret || undefined} />
          ) : null}
          <span className={styles.extra}>{character}</span>
        </span>
      ))}
      {active && caretIndex >= Math.max(targetCharacters.length, typedCharacters.length) ? (
        <i className={`${styles.caret} ${smoothCaret ? styles.smoothCaret : ""}`} data-style={caretStyle} data-blinking={blinkingCaret || undefined} />
      ) : null}
    </span>
  );
});

function now() {
  return performance.now();
}

export function TypingTest() {
  const router = useRouter();
  const { theme } = useTheme();
  const { settings, setSetting } = useSettings();
  const [selection, setSelection] = useState<Selection>({ mode: "time", value: 30 });
  const seedRef = useRef(initialSeed);
  const [engine, setEngine] = useState(() => createSession(selection, initialSeed, settings));
  const [focusLost, setFocusLost] = useState(false);
  const [customMode, setCustomMode] = useState<"time" | "words" | null>(null);
  const [customValue, setCustomValue] = useState("");
  const configurationDialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const composingRef = useRef(false);
  const pendingRestartRef = useRef(false);
  const initializedVisitRef = useRef(false);
  const savedCompletionRef = useRef(new WeakMap<TypingEngine, number>());
  const keystrokeLogRef = useRef<KeystrokeEntry[]>([]);
  const snapshot = useEngineSnapshot(engine);
  const accessibleTarget = useMemo(
    () => selection.mode === "zen" ? "Free typing area" : snapshot.targetWords.join(" "),
    [selection.mode, snapshot.targetWords],
  );
  const visibleStart = Math.max(0, snapshot.currentWordIndex - 30);
  const visibleWords = snapshot.words.slice(visibleStart, visibleStart + 100);

  const focusInput = useCallback(() => {
    if (engine.getSnapshot().status === "paused") {
      engine.dispatch({ type: "resume", at: now() });
    }
    inputRef.current?.focus({ preventScroll: true });
    setFocusLost(false);
  }, [engine]);

  const applySession = useCallback((nextSelection: Selection, seed: number, sessionSettings = settings) => {
    pendingRestartRef.current = false;
    keystrokeLogRef.current = [];
    seedRef.current = seed;
    setEngine(createSession(nextSelection, seed, sessionSettings));
    setSelection(nextSelection);
    setCustomMode(null);
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }, [settings]);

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
          keystrokeLogRef.current,
        );
        let result: TypingResult;
        try {
          result = await localStore.saveResult(draft);
        } catch {
          result = { ...draft, isPersonalBest: false };
        }
        try {
          await queueResultForCurrentUser(result);
        } catch {
          // A sync failure never blocks the local result or the results screen.
        }
        sessionStorage.setItem(sessionResultKey, JSON.stringify(result));
        router.push(`/results?test=${encodeURIComponent(result.id)}`);
      })();
    },
    [router],
  );

  const dispatchCommand = useCallback(
    (command: EngineCommand) => {
      let before = engine.getSnapshot();
      if (
        before.status === "paused"
        && command.type !== "pause"
        && command.type !== "resume"
        && command.type !== "restart"
      ) {
        engine.dispatch({ type: "resume", at: command.at });
        before = engine.getSnapshot();
      }
      let correct = true;
      if (command.type === "character" && before.config.mode !== "zen") {
        correct = command.value === before.targetWords[before.currentWordIndex]?.[before.currentInput.length];
      } else if (command.type === "space" && before.config.mode !== "zen") {
        correct = before.currentInput === before.targetWords[before.currentWordIndex];
      }
      const nextSnapshot = engine.dispatch(command);
      if (command.type === "restart") {
        keystrokeLogRef.current = [];
      } else if (
        command.type === "character" ||
        command.type === "space" ||
        command.type === "backspace"
      ) {
        keystrokeLogRef.current.push({
          type: command.type,
          t: Math.max(0, Math.round(nextSnapshot.elapsedMs)),
          ...(command.type === "character" ? { value: command.value } : {}),
          ...(command.type === "character" || command.type === "space"
            ? { correct }
            : {}),
          ...(command.type === "backspace" && command.control ? { control: true } : {}),
        });
      }
      if (before.status === "idle" && nextSnapshot.status === "running") {
        recordTestStarted();
      }
      if (
        settings.sound &&
        (command.type === "character" || command.type === "space")
      ) {
        playTypingSound(settings.soundPack, theme, correct);
      }
      if (nextSnapshot.status === "finished") {
        saveFinishedSession(engine, nextSnapshot);
      }
      return nextSnapshot;
    },
    [engine, saveFinishedSession, settings.sound, settings.soundPack, theme],
  );

  const dispatchText = useCallback(
    (text: string) => {
      for (const command of commandsFromText(text, now)) dispatchCommand(command);
    },
    [dispatchCommand],
  );

  useEffect(() => {
    if (initializedVisitRef.current) return;
    const parameters = new URLSearchParams(window.location.search);
    const mode = parameters.get("mode");
    const rawValue = parameters.get("value");
    const rawList = parameters.get("list");
    const requestedSettings: AppSettings = {
      ...settings,
      wordList:
        rawList === "english-200" || rawList === "english-1k" || rawList === "code"
          ? rawList
          : settings.wordList,
      punctuation: parameters.has("punct")
        ? parameters.get("punct") === "true"
        : settings.punctuation,
      numbers: parameters.has("nums")
        ? parameters.get("nums") === "true"
        : settings.numbers,
    };
    const value = Number(rawValue);
    const requestedSeed = Number(parameters.get("seed"));
    let nextSelection: Selection | undefined;
    if (mode === "time" && Number.isInteger(value) && value >= 1 && value <= 300) {
      nextSelection = { mode, value };
    } else if (mode === "words" && Number.isInteger(value) && value >= 1 && value <= 1_000) {
      nextSelection = { mode, value };
    } else if (mode === "quote" && quoteOptions.includes(rawValue as QuoteLength)) {
      nextSelection = { mode, value: rawValue as QuoteLength };
    } else if (mode === "zen") {
      nextSelection = { mode, value: "free" };
    }
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const canReuseRequestedSeed =
      navigation?.type !== "reload"
      && navigation?.type !== "back_forward"
      && parameters.has("seed")
      && Number.isSafeInteger(requestedSeed)
      && requestedSeed >= 0;
    const frame = requestAnimationFrame(() => {
      initializedVisitRef.current = true;
      applySession(
        nextSelection ?? selection,
        canReuseRequestedSeed ? requestedSeed >>> 0 : createVisitSeed(),
        requestedSettings,
      );
    });
    if (nextSelection) {
      if (requestedSettings.wordList !== settings.wordList) {
        setSetting("wordList", requestedSettings.wordList);
      }
      if (requestedSettings.punctuation !== settings.punctuation) {
        setSetting("punctuation", requestedSettings.punctuation);
      }
      if (requestedSettings.numbers !== settings.numbers) {
        setSetting("numbers", requestedSettings.numbers);
      }
    }
    return () => cancelAnimationFrame(frame);
  }, [applySession, selection, setSetting, settings]);

  useEffect(() => {
    const refreshRestoredVisit = (event: PageTransitionEvent) => {
      if (event.persisted) applySession(selection, createVisitSeed());
    };
    window.addEventListener("pageshow", refreshRestoredVisit);
    return () => window.removeEventListener("pageshow", refreshRestoredVisit);
  }, [applySession, selection]);

  useEffect(() => {
    const refreshReturnedTab = () => {
      if (
        document.visibilityState === "visible"
        && engine.getSnapshot().status === "idle"
      ) {
        applySession(selection, createVisitSeed());
      }
    };
    document.addEventListener("visibilitychange", refreshReturnedTab);
    return () => document.removeEventListener("visibilitychange", refreshReturnedTab);
  }, [applySession, engine, selection]);

  const engineSettingsKey = [
    settings.wordList,
    settings.punctuation,
    settings.numbers,
    settings.freedomMode,
    settings.confidenceMode,
    settings.stopOnError,
  ].join(":");
  const previousEngineSettings = useRef(engineSettingsKey);

  useEffect(() => {
    if (previousEngineSettings.current === engineSettingsKey) return;
    previousEngineSettings.current = engineSettingsKey;
    const frame = requestAnimationFrame(() => {
      setEngine(createSession(selection, seedRef.current, settings));
    });
    return () => cancelAnimationFrame(frame);
  }, [engineSettingsKey, selection, settings]);

  useEffect(() => {
    if (configurationDialogRef.current?.open) return;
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
    const handleWindowBlur = () => {
      setFocusLost(true);
      dispatchCommand({ type: "pause", at: now() });
    };
    window.addEventListener("blur", handleWindowBlur);
    return () => window.removeEventListener("blur", handleWindowBlur);
  }, [dispatchCommand]);

  useEffect(() => {
    function recoverTypingFocus(event: globalThis.KeyboardEvent) {
      setFocusLost(false);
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
          shiftKey: event.shiftKey,
          isComposing: event.isComposing,
        },
        now(),
      );
      if (
        !command ||
        (command.type === "restart" && !settings.quickRestart) ||
        command.type === "restart" ||
        (command.type === "finish" && selection.mode !== "quote" && selection.mode !== "zen")
      ) return;
      event.preventDefault();
      focusInput();
      dispatchCommand(command);
    }

    window.addEventListener("keydown", recoverTypingFocus);
    return () => window.removeEventListener("keydown", recoverTypingFocus);
  }, [dispatchCommand, focusInput, selection.mode, settings.quickRestart]);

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
        if (settings.tapeMode) {
          const viewportWidth = track.parentElement?.clientWidth ?? track.clientWidth;
          const offset = Math.max(0, activeWord.offsetLeft - viewportWidth * 0.35);
          track.style.setProperty("--words-shift-x", `${-offset}px`);
          track.style.setProperty("--words-shift", "0px");
        } else {
          const lineHeight = Number.parseFloat(getComputedStyle(track).lineHeight);
          const offset = Math.max(0, activeWord.offsetTop - lineHeight * 2);
          track.style.setProperty("--words-shift-x", "0px");
          track.style.setProperty("--words-shift", `${-offset}px`);
        }
      });
    };
    alignActiveWord();
    window.addEventListener("resize", alignActiveWord);
    return () => {
      window.removeEventListener("resize", alignActiveWord);
      cancelAnimationFrame(frame);
    };
  }, [settings.tapeMode, snapshot.currentInput, snapshot.currentWordIndex]);

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (pendingRestartRef.current && event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      pendingRestartRef.current = false;
      dispatchCommand({ type: "restart", at: now() });
      return;
    }
    const command = commandFromKeyboard(
      {
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        isComposing: event.nativeEvent.isComposing,
      },
      now(),
    );
    if (!command) return;
    if (command.type === "restart" && !settings.quickRestart) {
      event.preventDefault();
      pendingRestartRef.current = true;
      return;
    }
    pendingRestartRef.current = false;
    if (
      command.type === "finish" &&
      selection.mode !== "quote" &&
      selection.mode !== "zen"
    ) return;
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

  function submitCustomValue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!customMode) return;
    const value = Number(customValue);
    const maximum = customMode === "time" ? 300 : 1_000;
    if (!Number.isInteger(value) || value < 1 || value > maximum) return;
    replaceSession({ mode: customMode, value });
  }

  const elapsedRatio = selection.mode === "time"
    ? snapshot.elapsedMs / (selection.value * 1_000)
    : selection.mode === "words"
      ? snapshot.status === "finished" ? 1 : snapshot.currentWordIndex / selection.value
      : selection.mode === "quote"
        ? snapshot.status === "finished" ? 1 : snapshot.currentWordIndex / snapshot.targetWords.length
        : 0;
  const progress = Math.min(100, Math.max(0, elapsedRatio * 100));
  const counter = selection.mode === "time"
    ? Math.max(0, Math.ceil(selection.value - snapshot.elapsedMs / 1_000))
    : selection.mode === "words"
      ? snapshot.status === "finished" ? 0 : selection.value - snapshot.currentWordIndex
      : selection.mode === "quote"
        ? `${Math.min(snapshot.targetWords.length, snapshot.currentWordIndex + (snapshot.status === "finished" ? 1 : 0))}/${snapshot.targetWords.length}`
        : Math.floor(snapshot.elapsedMs / 1_000);
  const counterLabel = selection.mode === "time"
    ? "seconds"
    : selection.mode === "words"
      ? "words left"
      : selection.mode === "quote"
        ? "quote words"
        : "seconds free";
  const statusLabel =
    snapshot.status === "idle"
      ? "start typing"
      : snapshot.status === "running"
        ? "typing"
        : snapshot.status === "paused"
          ? "paused"
          : "test complete";

  const selectionLabel = selection.mode === "time"
    ? `${selection.value} seconds`
    : selection.mode === "words"
      ? `${selection.value} words`
      : selection.mode === "quote"
        ? `${selection.value} quote`
        : "free typing";

  const configurationControls = (autoFocusCustom: boolean) => (
    <>
      {selection.mode === "time" || selection.mode === "words" ? (
        <section className={styles.controlGroup} aria-label="Text options">
          <span className={styles.controlLabel}>Text options</span>
          <div className={styles.segment}>
            <button
              className={settings.punctuation ? styles.selected : undefined}
              type="button"
              aria-pressed={settings.punctuation}
              onClick={() => setSetting("punctuation", !settings.punctuation)}
            >
              @ punctuation
            </button>
            <button
              className={settings.numbers ? styles.selected : undefined}
              type="button"
              aria-pressed={settings.numbers}
              onClick={() => setSetting("numbers", !settings.numbers)}
            >
              # numbers
            </button>
          </div>
        </section>
      ) : null}
      <section className={styles.controlGroup} aria-label="Test mode">
        <span className={styles.controlLabel}>Test mode</span>
        <div className={styles.segment}>
          {(["time", "words", "quote", "zen"] as const).map((mode) => (
            <button
              className={selection.mode === mode ? styles.selected : undefined}
              type="button"
              aria-pressed={selection.mode === mode}
              key={mode}
              onClick={() => {
                const next = mode === "time"
                  ? { mode, value: 30 } as const
                  : mode === "words"
                    ? { mode, value: 25 } as const
                    : mode === "quote"
                      ? { mode, value: "short" } as const
                      : { mode, value: "free" } as const;
                replaceSession(next);
              }}
            >
              {mode}
            </button>
          ))}
        </div>
      </section>
      {selection.mode !== "zen" ? (
        <section className={styles.controlGroup} aria-label="Test length">
          <span className={styles.controlLabel}>Test length</span>
          <div className={styles.segment}>
            {selection.mode === "quote"
              ? quoteOptions.map((value) => (
                  <button
                    className={selection.value === value ? styles.selected : undefined}
                    type="button"
                    aria-pressed={selection.value === value}
                    key={value}
                    onClick={() => replaceSession({ mode: "quote", value })}
                  >
                    {value}
                  </button>
                ))
              : (selection.mode === "time" ? timeOptions : wordOptions).map((value) => (
                  <button
                    className={selection.value === value ? styles.selected : undefined}
                    type="button"
                    aria-pressed={selection.value === value}
                    key={value}
                    onClick={() => replaceSession({ mode: selection.mode, value })}
                  >
                    {value}
                  </button>
                ))}
            {selection.mode === "time" || selection.mode === "words" ? (
              <button
                className={
                  customMode === selection.mode ||
                  !(selection.mode === "time" ? timeOptions : wordOptions).includes(
                    selection.value as never,
                  )
                    ? styles.selected
                    : undefined
                }
                type="button"
                aria-expanded={customMode === selection.mode}
                onClick={() => {
                  setCustomMode(selection.mode);
                  setCustomValue(String(selection.value));
                }}
              >
                custom
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
      {customMode ? (
        <form className={styles.customForm} onSubmit={submitCustomValue}>
          <label>
            <span>{customMode === "time" ? "seconds" : "words"}</span>
            <input
              type="number"
              min="1"
              max={customMode === "time" ? 300 : 1_000}
              value={customValue}
              onChange={(event) => setCustomValue(event.target.value)}
              autoFocus={autoFocusCustom}
              required
            />
          </label>
          <button type="submit">apply</button>
        </form>
      ) : null}
    </>
  );

  return (
    <div className={styles.page}>
      <p className={styles.mobileNotice}>
        Keyboard needed. On phone: tap the words, a hidden input opens your keyboard.
      </p>
      <div className={`${styles.modeRow} ${styles.desktopModeRow}`} aria-label="Test configuration">
        {configurationControls(true)}
      </div>
      <button
        className={styles.mobileSettingsButton}
        type="button"
        aria-haspopup="dialog"
        onClick={() => configurationDialogRef.current?.showModal()}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M7 14v6" />
        </svg>
        <span><strong>test settings</strong><small>{selection.mode} · {selectionLabel}</small></span>
      </button>
      <dialog
        ref={configurationDialogRef}
        className={styles.mobileSettingsDialog}
        aria-labelledby="mobile-settings-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className={styles.mobileSettingsPanel}>
          <header>
            <div>
              <span>set your smash</span>
              <h2 id="mobile-settings-title">Test settings</h2>
            </div>
            <button type="button" aria-label="Close test settings" onClick={() => configurationDialogRef.current?.close()}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
          </header>
          <div className={styles.mobileSettingsControls}>{configurationControls(false)}</div>
          <button className={styles.mobileSettingsDone} type="button" onClick={() => configurationDialogRef.current?.close()}>
            done
          </button>
        </div>
      </dialog>

      <section
        className={styles.stage}
        data-blind={settings.blindMode}
        data-tape={settings.tapeMode}
        data-hide-live={settings.hideLiveStats}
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
            <span>{counterLabel}</span>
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
            {selection.mode === "zen" && snapshot.status === "idle" ? (
              <span className={styles.zenPrompt}>just type. nothing to match.</span>
            ) : null}
            {visibleWords.map((word, visibleIndex) => {
              const index = visibleStart + visibleIndex;
              return (
                <TypingWord
                  key={`${snapshot.config.seed}-${index}`}
                  index={index}
                  target={word.target}
                  typed={word.typed}
                  status={word.status}
                  caretStyle={settings.caretStyle}
                  smoothCaret={settings.smoothCaret}
                  blinkingCaret={snapshot.status === "idle"}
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
              <span>click here or press any key to focus</span>
            </button>
          ) : null}
        </div>

        {selection.mode !== "zen" ? (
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
        ) : null}
        <div className={styles.hints}>
          <span><kbd>tab</kbd> restart</span>
          <span><kbd>esc</kbd> commands</span>
          <span><kbd>shift</kbd> + <kbd>enter</kbd> finish (zen, quote)</span>
          <span><kbd>ctrl</kbd> + <kbd>backspace</kbd> delete word</span>
        </div>
      </section>
    </div>
  );
}
