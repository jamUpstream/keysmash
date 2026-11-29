import type {
  ImportSummary,
  ResultDraft,
  ResultMode,
  TypingResult,
} from "./types";

export interface ResultStore {
  saveResult(result: ResultDraft): Promise<TypingResult>;
  getResult(id: string): Promise<TypingResult | undefined>;
  getLatestResult(): Promise<TypingResult | undefined>;
  getPersonalBest(mode: ResultMode, value: number | string): Promise<TypingResult | undefined>;
  listResults(): Promise<TypingResult[]>;
  importResults(results: readonly TypingResult[]): Promise<ImportSummary>;
  updateSyncState(
    id: string,
    state: TypingResult["syncState"],
    reason?: string,
    ownerUserId?: string,
  ): Promise<void>;
  clear(): Promise<void>;
}
