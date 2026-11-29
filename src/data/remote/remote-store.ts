import type { ResultStore } from "@/data/store";
import type { ImportSummary, ResultDraft, ResultMode, TypingResult } from "@/data/types";

interface SyncResponse {
  result: TypingResult;
  leaderboardStatus: "accepted" | "not_eligible" | "rejected";
  reason?: string;
}
export class RemoteStore implements ResultStore {
  constructor(private readonly accessToken: () => Promise<string | null>) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const token = await this.accessToken();
    if (!token) throw new Error("Authentication is required to sync results.");
    const response = await fetch(path, {
      ...init,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
        ...init?.headers,
      },
    });
    if (!response.ok) throw new Error(`Remote store request failed (${response.status}).`);
    return response.json() as Promise<T>;
  }

  async saveResult(draft: ResultDraft) {
    const localShape: TypingResult = { ...draft, isPersonalBest: false };
    const response = await this.request<SyncResponse>("/api/results", {
      method: "POST",
      body: JSON.stringify({ result: localShape }),
    });
    return response.result;
  }

  async getResult(id: string) {
    return (await this.listResults()).find((result) => result.id === id);
  }

  async getLatestResult() {
    return (await this.listResults()).at(0);
  }

  async getPersonalBest(mode: ResultMode, value: number | string) {
    return (await this.listResults())
      .filter((result) => result.config.mode === mode && result.config.value === value)
      .sort((left, right) => right.metrics.wpm - left.metrics.wpm)[0];
  }

  async listResults() {
    const results: TypingResult[] = [];
    for (let page = 0; ; page += 1) {
      const response = await this.request<{ results: TypingResult[]; hasMore: boolean }>(
        `/api/results?page=${page}`,
      );
      results.push(...response.results);
      if (!response.hasMore) return results;
    }
  }

  async importResults(results: readonly TypingResult[]): Promise<ImportSummary> {
    let imported = 0;
    for (const result of results) {
      await this.saveResult(result);
      imported += 1;
    }
    return { imported, skipped: results.length - imported };
  }

  async updateSyncState() {
    // Remote state is assigned by the submission endpoint, never by the UI.
  }

  async clear() {
    throw new Error("Clearing local data never deletes synced account history.");
  }
}
