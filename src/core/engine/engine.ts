import { calculateMetrics } from "./metrics";
import type {
  CharacterCounts,
  CharacterSnapshot,
  CreateEngineOptions,
  EngineCommand,
  EngineSnapshot,
  EngineStatus,
  SecondSample,
  TypingConfig,
  TypingEngine,
  WordSnapshot,
} from "./types";

interface CommittedWord {
  target: string;
  typed: string;
}

const emptyCounts: CharacterCounts = {
  correct: 0,
  incorrect: 0,
  extra: 0,
  missed: 0,
};

function validateTimestamp(at: number) {
  if (!Number.isFinite(at) || at < 0) {
    throw new RangeError("Command timestamps must be finite and non-negative.");
  }
}

function validateOptions(options: CreateEngineOptions) {
  if (!Number.isInteger(options.config.seed)) {
    throw new RangeError("The target seed must be an integer.");
  }

  if (
    options.config.mode === "time" &&
    (!Number.isFinite(options.config.durationSeconds) ||
      options.config.durationSeconds <= 0 ||
      options.config.durationSeconds > 300)
  ) {
    throw new RangeError("Time tests require a duration from 1 to 300 seconds.");
  }

  if (
    options.config.mode === "words" &&
    (!Number.isInteger(options.config.wordCount) ||
      options.config.wordCount <= 0 ||
      options.config.wordCount > 1_000)
  ) {
    throw new RangeError("Word tests require 1 to 1000 words.");
  }

  const targets = options.targetWords ?? [];
  if (options.config.mode !== "zen" && targets.length === 0) {
    throw new RangeError("Target-based tests require at least one word.");
  }
  if (
    options.config.mode === "words" &&
    targets.length < options.config.wordCount
  ) {
    throw new RangeError("A word test needs one target for every requested word.");
  }
  if (targets.some((word) => word.length === 0 || /\s/u.test(word))) {
    throw new RangeError("Target words must be non-empty and contain no whitespace.");
  }
}

function classifyCharacters(target: string, typed: string) {
  return Array.from(typed, (value, index): CharacterSnapshot => {
    const expected = target[index];
    return {
      value,
      expected,
      status:
        expected === undefined
          ? "extra"
          : value === expected
            ? "correct"
            : "incorrect",
    };
  });
}

class KeysmashEngine implements TypingEngine {
  private readonly config: Readonly<TypingConfig>;
  private readonly targetWords: readonly string[];
  private readonly pendingWords: readonly WordSnapshot[];
  private readonly listeners = new Set<() => void>();
  private status: EngineStatus = "idle";
  private committedWords: CommittedWord[] = [];
  private currentInput = "";
  private currentWordIndex = 0;
  private startedAt: number | null = null;
  private pausedAt: number | null = null;
  private finishedAt: number | null = null;
  private currentTime = 0;
  private lastTimestamp: number | null = null;
  private allTypedChars = 0;
  private correctKeystrokes = 0;
  private totalKeystrokes = 0;
  private errorAttempts = 0;
  private lastSampleTypedChars = 0;
  private lastSampleErrors = 0;
  private samples: SecondSample[] = [];
  private snapshot: EngineSnapshot;

  constructor(options: CreateEngineOptions) {
    validateOptions(options);
    this.config = Object.freeze({ ...options.config });
    this.targetWords = Object.freeze([...(options.targetWords ?? [])]);
    this.pendingWords = Object.freeze(
      this.targetWords.map((target) =>
        Object.freeze({
          target,
          typed: "",
          status: "pending" as const,
          characters: Object.freeze([]),
        }),
      ),
    );
    this.snapshot = this.createSnapshot();
  }

  dispatch(command: EngineCommand) {
    validateTimestamp(command.at);

    if (command.type === "restart") {
      this.restart(command.at);
      return this.publish();
    }

    if (this.lastTimestamp !== null && command.at < this.lastTimestamp) {
      throw new RangeError("Command timestamps must be monotonic.");
    }
    this.lastTimestamp = command.at;

    if (this.status === "finished") return this.snapshot;

    if (command.type === "pause") {
      if (this.advanceTime(command.at)) return this.publish();
      if (this.status === "running") {
        this.status = "paused";
        this.pausedAt = command.at;
      }
      return this.publish();
    }

    if (this.status === "paused") {
      if (command.type === "resume") this.resume(command.at);
      return this.publish();
    }

    if (command.type === "resume") return this.snapshot;

    if (this.advanceTime(command.at)) return this.publish();

    switch (command.type) {
      case "character":
        this.typeCharacter(command.value, command.at);
        break;
      case "space":
        this.typeSpace(command.at);
        break;
      case "backspace":
        this.backspace(command.control ?? false);
        break;
      case "finish":
        if (this.config.mode === "quote" || this.config.mode === "zen") {
          this.finish(command.at);
        }
        break;
      case "tick":
        break;
    }

    return this.publish();
  }

  getSnapshot() {
    return this.snapshot;
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private restart(at: number) {
    this.status = "idle";
    this.committedWords = [];
    this.currentInput = "";
    this.currentWordIndex = 0;
    this.startedAt = null;
    this.pausedAt = null;
    this.finishedAt = null;
    this.currentTime = at;
    this.lastTimestamp = at;
    this.allTypedChars = 0;
    this.correctKeystrokes = 0;
    this.totalKeystrokes = 0;
    this.errorAttempts = 0;
    this.lastSampleTypedChars = 0;
    this.lastSampleErrors = 0;
    this.samples = [];
  }

  private start(at: number) {
    if (this.status !== "idle") return;
    this.status = "running";
    this.startedAt = at;
    this.currentTime = at;
  }

  private resume(at: number) {
    if (this.status !== "paused" || this.startedAt === null || this.pausedAt === null) return;
    this.startedAt += at - this.pausedAt;
    this.status = "running";
    this.pausedAt = null;
    this.currentTime = at;
  }

  private advanceTime(at: number) {
    this.currentTime = at;
    if (this.status !== "running" || this.startedAt === null) return false;

    if (this.config.mode === "time") {
      const deadline =
        this.startedAt + Math.round(this.config.durationSeconds * 1_000);
      const sampleUntil = Math.min(at, deadline);
      this.captureFullSamples(sampleUntil);
      if (at >= deadline) this.finish(deadline);
      return at >= deadline;
    }

    this.captureFullSamples(at);
    return false;
  }

  private typeCharacter(value: string, at: number) {
    if (Array.from(value).length !== 1 || /\s/u.test(value)) {
      throw new RangeError("Character commands require one non-whitespace character.");
    }

    this.start(at);
    this.allTypedChars += 1;
    this.totalKeystrokes += 1;

    const target = this.currentTarget();
    const expected = this.config.mode === "zen" ? value : target[this.currentInput.length];
    const correct = value === expected;
    if (correct) this.correctKeystrokes += 1;
    else this.errorAttempts += 1;

    if (!correct && this.config.stopOnError === "letter") return;

    this.currentInput += value;

    const completedTarget = this.currentInput === target;
    if (
      completedTarget &&
      ((this.config.mode === "words" &&
        this.currentWordIndex === this.config.wordCount - 1) ||
        (this.config.mode === "quote" &&
          this.currentWordIndex === this.targetWords.length - 1))
    ) {
      this.finish(at);
    }
  }

  private typeSpace(at: number) {
    if (this.currentInput.length === 0) return;

    this.start(at);
    const target = this.currentTarget();
    const correctWord = this.config.mode === "zen" || this.currentInput === target;
    this.allTypedChars += 1;
    this.totalKeystrokes += 1;
    if (correctWord) this.correctKeystrokes += 1;
    else this.errorAttempts += 1;

    if (!correctWord && this.config.stopOnError === "word") return;

    this.committedWords.push({ target, typed: this.currentInput });
    this.currentInput = "";
    this.currentWordIndex += 1;
  }

  private backspace(control: boolean) {
    if (this.config.confidenceMode) return;

    if (this.currentInput.length > 0) {
      this.currentInput = control
        ? ""
        : Array.from(this.currentInput).slice(0, -1).join("");
      return;
    }

    if (control) return;
    const previous = this.committedWords.at(-1);
    if (!previous) return;

    const canReopen =
      this.config.freedomMode || previous.typed !== previous.target;
    if (!canReopen) return;

    this.committedWords.pop();
    this.currentWordIndex -= 1;
    this.currentInput = previous.typed;
  }

  private currentTarget() {
    if (this.config.mode === "zen") return this.currentInput;
    return this.targetWords[this.currentWordIndex] ?? "";
  }

  private captureFullSamples(until: number) {
    if (this.startedAt === null) return;
    let nextBoundary = this.startedAt + (this.samples.length + 1) * 1_000;

    while (nextBoundary <= until) {
      this.captureSample(nextBoundary, 1_000);
      nextBoundary += 1_000;
    }
  }

  private captureSample(at: number, bucketDurationMs: number) {
    if (this.startedAt === null) return;
    const typedDelta = this.allTypedChars - this.lastSampleTypedChars;
    const errorDelta = this.errorAttempts - this.lastSampleErrors;
    const elapsedMs = at - this.startedAt;
    const metrics = this.metricsAt(elapsedMs, [
      ...this.samples.map((sample) => sample.rawPerSecond),
      typedDelta / 5 / (bucketDurationMs / 60_000),
    ]);

    this.samples.push({
      second: this.samples.length + 1,
      wpm: metrics.wpm,
      raw: metrics.raw,
      rawPerSecond: typedDelta / 5 / (bucketDurationMs / 60_000),
      errors: errorDelta,
    });
    this.lastSampleTypedChars = this.allTypedChars;
    this.lastSampleErrors = this.errorAttempts;
  }

  private finish(at: number) {
    if (this.status !== "running" || this.startedAt === null) return;
    this.captureFullSamples(at);

    const elapsedMs = Math.max(0, at - this.startedAt);
    const sampledMs = this.samples.length * 1_000;
    if (elapsedMs > sampledMs) {
      this.captureSample(at, elapsedMs - sampledMs);
    }

    this.status = "finished";
    this.pausedAt = null;
    this.finishedAt = at;
    this.currentTime = at;
  }

  private correctScoringChars() {
    let total = 0;
    for (const word of this.committedWords) {
      if (word.typed === word.target || this.config.mode === "zen") {
        total += word.typed.length + 1;
      }
    }

    const target = this.currentTarget();
    if (
      this.currentInput.length > 0 &&
      (this.config.mode === "zen" || this.currentInput === target)
    ) {
      total += this.currentInput.length;
    }
    return total;
  }

  private characterCounts(): CharacterCounts {
    if (this.status !== "finished") return emptyCounts;

    const counts: CharacterCounts = { ...emptyCounts };
    const visited = [...this.committedWords];
    if (this.currentInput.length > 0 || this.config.mode === "quote") {
      visited.push({ target: this.currentTarget(), typed: this.currentInput });
    }

    for (const word of visited) {
      if (this.config.mode === "zen") {
        counts.correct += word.typed.length;
        continue;
      }
      for (const character of classifyCharacters(word.target, word.typed)) {
        counts[character.status === "incorrect" ? "incorrect" : character.status] +=
          1;
      }
      counts.missed += Math.max(0, word.target.length - word.typed.length);
    }

    if (this.config.mode === "quote") {
      for (let index = this.currentWordIndex + 1; index < this.targetWords.length; index += 1) {
        counts.missed += this.targetWords[index].length;
      }
    }

    return counts;
  }

  private metricsAt(elapsedMs: number, rawSamples = this.samples.map((sample) => sample.rawPerSecond)) {
    return calculateMetrics({
      durationMs: elapsedMs,
      correctChars: this.correctScoringChars(),
      allTypedChars: this.allTypedChars,
      correctKeystrokes: this.correctKeystrokes,
      totalKeystrokes: this.totalKeystrokes,
      rawPerSecond: rawSamples,
    });
  }

  private wordSnapshots(): WordSnapshot[] {
    if (this.config.mode === "zen") {
      return [
        ...this.committedWords.map((word) => ({
          target: word.typed,
          typed: word.typed,
          status: "correct" as const,
          characters: classifyCharacters(word.typed, word.typed),
        })),
        {
          target: this.currentInput,
          typed: this.currentInput,
          status: "active" as const,
          characters: classifyCharacters(this.currentInput, this.currentInput),
        },
      ];
    }

    const words = [...this.pendingWords];
    for (let index = 0; index < this.committedWords.length; index += 1) {
      const committed = this.committedWords[index];
      words[index] = {
        target: committed.target,
        typed: committed.typed,
        status: committed.typed === committed.target ? "correct" : "incorrect",
        characters: classifyCharacters(committed.target, committed.typed),
      };
    }

    const target = this.targetWords[this.currentWordIndex];
    if (target !== undefined) {
      let status: WordSnapshot["status"] = "active";
      if (this.status === "finished" && this.currentInput === target) status = "correct";
      else if (
        this.status === "finished" &&
        (this.currentInput.length > 0 || this.config.mode === "quote")
      ) {
        status = "incorrect";
      } else if (this.status === "finished") status = "pending";

      words[this.currentWordIndex] = {
        target,
        typed: this.currentInput,
        status,
        characters: classifyCharacters(target, this.currentInput),
      };
    }
    return words;
  }

  private createSnapshot(): EngineSnapshot {
    const elapsedAt = this.status === "paused"
      ? this.pausedAt
      : (this.finishedAt ?? this.currentTime);
    const elapsedMs =
      this.startedAt === null
        ? 0
        : (elapsedAt ?? this.currentTime) - this.startedAt;
    return Object.freeze({
      status: this.status,
      config: this.config,
      targetWords: this.targetWords,
      words: Object.freeze(this.wordSnapshots()),
      currentWordIndex: this.currentWordIndex,
      currentInput: this.currentInput,
      startedAt: this.startedAt,
      finishedAt: this.finishedAt,
      elapsedMs,
      counts: Object.freeze(this.characterCounts()),
      metrics: Object.freeze(this.metricsAt(elapsedMs)),
      samples: Object.freeze([...this.samples]),
    });
  }

  private publish() {
    this.snapshot = this.createSnapshot();
    for (const listener of this.listeners) listener();
    return this.snapshot;
  }
}

export function createTypingEngine(options: CreateEngineOptions): TypingEngine {
  return new KeysmashEngine(options);
}
