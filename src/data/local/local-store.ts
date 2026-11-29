import type { ResultStore } from "../store";
import {
  isTypingResult,
  resultModeKey,
  type ImportSummary,
  type ResultDraft,
  type ResultMode,
  type TypingResult,
} from "../types";
import { localDatabaseName, openLocalDatabase, type LocalDatabase } from "./db";

function byWpm(highest: TypingResult | undefined, result: TypingResult) {
  return !highest || result.metrics.wpm > highest.metrics.wpm ? result : highest;
}

function toDraft(result: TypingResult): ResultDraft {
  const draft: ResultDraft = {
    schemaVersion: result.schemaVersion,
    id: result.id,
    testId: result.testId,
    modeKey: result.modeKey,
    startedAt: result.startedAt,
    completedAt: result.completedAt,
    durationMs: result.durationMs,
    config: result.config,
    metrics: result.metrics,
    counts: result.counts,
    samples: result.samples,
    keystrokeLog: result.keystrokeLog,
    syncState: result.syncState,
    syncReason: result.syncReason,
    syncOwnerId: result.syncOwnerId,
  };
  return draft;
}

export class LocalStore implements ResultStore {
  private readonly name: string;
  private database: Promise<LocalDatabase> | null = null;

  constructor(name = localDatabaseName) {
    this.name = name;
  }

  private getDatabase() {
    this.database ??= openLocalDatabase(this.name);
    return this.database;
  }

  async saveResult(draft: ResultDraft) {
    const database = await this.getDatabase();
    const transaction = database.transaction("results", "readwrite");
    const store = transaction.objectStore("results");
    const duplicate =
      (await store.get(draft.id)) ??
      (await store.index("by-test-completed").get([draft.testId, draft.completedAt]));
    if (duplicate && isTypingResult(duplicate)) {
      await transaction.done;
      return duplicate;
    }

    const sameMode = (await store.index("by-mode-key").getAll(draft.modeKey)).filter(
      isTypingResult,
    );
    const previousBest = sameMode.reduce<TypingResult | undefined>(byWpm, undefined);
    const result: TypingResult = {
      ...draft,
      isPersonalBest:
        previousBest === undefined || draft.metrics.wpm > previousBest.metrics.wpm,
    };
    await store.put(result);
    await transaction.done;
    return result;
  }

  async getResult(id: string) {
    const value = await (await this.getDatabase()).get("results", id);
    return isTypingResult(value) ? value : undefined;
  }

  async getLatestResult() {
    const values = (await (
      await this.getDatabase()
    ).getAllFromIndex("results", "by-completed-at")).filter(isTypingResult);
    return values.at(-1);
  }

  async getPersonalBest(mode: ResultMode, value: number | string) {
    const values = (await (
      await this.getDatabase()
    ).getAllFromIndex("results", "by-mode-key", resultModeKey(mode, value))).filter(
      isTypingResult,
    );
    return values.reduce<TypingResult | undefined>(byWpm, undefined);
  }

  async listResults() {
    const values = (await (await this.getDatabase()).getAll("results")).filter(
      isTypingResult,
    );
    return values.sort((left, right) => right.completedAt.localeCompare(left.completedAt));
  }

  async importResults(results: readonly TypingResult[]): Promise<ImportSummary> {
    const database = await this.getDatabase();
    let imported = 0;
    for (const result of results) {
      const duplicate =
        (await database.get("results", result.id)) ??
        (await database.getFromIndex("results", "by-test-completed", [
          result.testId,
          result.completedAt,
        ]));
      if (!duplicate) {
        await this.saveResult(toDraft(result));
        imported += 1;
      }
    }
    return { imported, skipped: results.length - imported };
  }

  async updateSyncState(
    id: string,
    syncState: TypingResult["syncState"],
    syncReason?: string,
    syncOwnerId?: string,
  ) {
    const database = await this.getDatabase();
    const result = await database.get("results", id);
    if (!isTypingResult(result)) return;
    await database.put("results", {
      ...result,
      syncState,
      syncReason,
      syncOwnerId: syncOwnerId ?? result.syncOwnerId,
    });
  }

  async clear() {
    const database = await this.getDatabase();
    const transaction = database.transaction(["results", "syncQueue"], "readwrite");
    await Promise.all([
      transaction.objectStore("results").clear(),
      transaction.objectStore("syncQueue").clear(),
      transaction.done,
    ]);
  }

  async close() {
    if (!this.database) return;
    (await this.database).close();
    this.database = null;
  }
}

export const localStore = new LocalStore();
