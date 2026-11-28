import type { StopOnError } from "@/core/engine";
import type { WordListId } from "@/core/generation";

export type CaretStyle = "line" | "block" | "underline" | "outline";
export type TypingFont = "theme" | "space" | "jetbrains" | "plex";
export type SoundPack = "theme" | "thock" | "bubble" | "click";

export interface AppSettings {
  version: 1;
  caretStyle: CaretStyle;
  smoothCaret: boolean;
  fontSize: number;
  typingFont: TypingFont;
  wordList: WordListId;
  language: "english";
  quickRestart: boolean;
  blindMode: boolean;
  stopOnError: StopOnError;
  confidenceMode: boolean;
  freedomMode: boolean;
  tapeMode: boolean;
  hideLiveStats: boolean;
  reducedMotion: boolean;
  sound: boolean;
  soundPack: SoundPack;
  punctuation: boolean;
  numbers: boolean;
}

export const settingsStorageKey = "keysmash.settings";

export const defaultSettings: AppSettings = {
  version: 1,
  caretStyle: "block",
  smoothCaret: true,
  fontSize: 30,
  typingFont: "theme",
  wordList: "english-200",
  language: "english",
  quickRestart: true,
  blindMode: false,
  stopOnError: "off",
  confidenceMode: false,
  freedomMode: false,
  tapeMode: false,
  hideLiveStats: false,
  reducedMotion: false,
  sound: false,
  soundPack: "theme",
  punctuation: false,
  numbers: false,
};

function oneOf<T extends string>(value: unknown, values: readonly T[], fallback: T) {
  return typeof value === "string" && values.includes(value as T)
    ? (value as T)
    : fallback;
}

function boolean(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeSettings(value: unknown): AppSettings {
  if (!value || typeof value !== "object") return defaultSettings;
  const candidate = value as Partial<Record<keyof AppSettings, unknown>>;
  const fontSize =
    typeof candidate.fontSize === "number" && Number.isFinite(candidate.fontSize)
      ? Math.round(Math.min(44, Math.max(22, candidate.fontSize)))
      : defaultSettings.fontSize;

  return {
    version: 1,
    caretStyle: oneOf(candidate.caretStyle, ["line", "block", "underline", "outline"], defaultSettings.caretStyle),
    smoothCaret: boolean(candidate.smoothCaret, defaultSettings.smoothCaret),
    fontSize,
    typingFont: oneOf(candidate.typingFont, ["theme", "space", "jetbrains", "plex"], defaultSettings.typingFont),
    wordList: oneOf(candidate.wordList, ["english-200", "english-1k", "code"], defaultSettings.wordList),
    language: "english",
    quickRestart: boolean(candidate.quickRestart, defaultSettings.quickRestart),
    blindMode: boolean(candidate.blindMode, defaultSettings.blindMode),
    stopOnError: oneOf(candidate.stopOnError, ["off", "letter", "word"], defaultSettings.stopOnError),
    confidenceMode: boolean(candidate.confidenceMode, defaultSettings.confidenceMode),
    freedomMode: boolean(candidate.freedomMode, defaultSettings.freedomMode),
    tapeMode: boolean(candidate.tapeMode, defaultSettings.tapeMode),
    hideLiveStats: boolean(candidate.hideLiveStats, defaultSettings.hideLiveStats),
    reducedMotion: boolean(candidate.reducedMotion, defaultSettings.reducedMotion),
    sound: boolean(candidate.sound, defaultSettings.sound),
    soundPack: oneOf(candidate.soundPack, ["theme", "thock", "bubble", "click"], defaultSettings.soundPack),
    punctuation: boolean(candidate.punctuation, defaultSettings.punctuation),
    numbers: boolean(candidate.numbers, defaultSettings.numbers),
  };
}
