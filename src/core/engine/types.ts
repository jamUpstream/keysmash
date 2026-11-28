export type EngineStatus = "idle" | "running" | "paused" | "finished";

export type StopOnError = "off" | "letter" | "word";
export type EngineWordList = "english-200" | "english-1k" | "code";

export interface BehaviorConfig {
  freedomMode: boolean;
  confidenceMode: boolean;
  stopOnError: StopOnError;
}

export type ModeConfig =
  | { mode: "time"; durationSeconds: number }
  | { mode: "words"; wordCount: number }
  | { mode: "quote"; quoteId: string }
  | { mode: "zen" };

export type TypingConfig = ModeConfig &
  BehaviorConfig & {
    seed: number;
    wordList?: EngineWordList;
    punctuation?: boolean;
    numbers?: boolean;
  };

export type EngineCommand =
  | { type: "character"; value: string; at: number }
  | { type: "space"; at: number }
  | { type: "backspace"; control?: boolean; at: number }
  | { type: "tick"; at: number }
  | { type: "pause"; at: number }
  | { type: "resume"; at: number }
  | { type: "finish"; at: number }
  | { type: "restart"; at: number };

export type CharacterStatus = "correct" | "incorrect" | "extra";

export interface CharacterSnapshot {
  value: string;
  expected?: string;
  status: CharacterStatus;
}

export type WordStatus = "pending" | "active" | "correct" | "incorrect";

export interface WordSnapshot {
  target: string;
  typed: string;
  status: WordStatus;
  characters: readonly CharacterSnapshot[];
}

export interface CharacterCounts {
  correct: number;
  incorrect: number;
  extra: number;
  missed: number;
}

export interface MetricInputs {
  durationMs: number;
  correctChars: number;
  allTypedChars: number;
  correctKeystrokes: number;
  totalKeystrokes: number;
  rawPerSecond: readonly number[];
}

export interface TypingMetrics {
  wpm: number;
  raw: number;
  accuracy: number;
  consistency: number;
}

export interface SecondSample {
  second: number;
  wpm: number;
  raw: number;
  rawPerSecond: number;
  errors: number;
}

export interface EngineSnapshot {
  status: EngineStatus;
  config: Readonly<TypingConfig>;
  targetWords: readonly string[];
  words: readonly WordSnapshot[];
  currentWordIndex: number;
  currentInput: string;
  startedAt: number | null;
  finishedAt: number | null;
  elapsedMs: number;
  counts: Readonly<CharacterCounts>;
  metrics: Readonly<TypingMetrics>;
  samples: readonly SecondSample[];
}

export interface TypingEngine {
  dispatch(command: EngineCommand): EngineSnapshot;
  getSnapshot(): EngineSnapshot;
  subscribe(listener: () => void): () => void;
}

export interface CreateEngineOptions {
  config: TypingConfig;
  targetWords?: readonly string[];
}
