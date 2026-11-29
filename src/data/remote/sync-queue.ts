import type { TypingResult } from "@/data/types";
import { localStore } from "@/data/local/local-store";
import { openLocalDatabase, type SyncQueueEntry } from "@/data/local/db";

export const resultsUpdatedEvent = "keysmash-results-updated";
export const syncRequestedEvent = "keysmash-sync-requested";

export function retryDelay(attempts: number) {
  return Math.min(60 * 60_000, 2 ** Math.min(attempts, 11) * 2_000);
}
export async function enqueueResult(result: TypingResult, now = Date.now()) {
  const database = await openLocalDatabase();
  const existing = await database.get("syncQueue", result.id);
  const entry: SyncQueueEntry = existing ?? {
    resultId: result.id,
    result: { ...result, syncState: "queued" },
    attempts: 0,
    nextAttemptAt: now,
    queuedAt: now,
  };
  await database.put("syncQueue", entry);
  database.close();
  await localStore.updateSyncState(result.id, "queued");
}

export async function getDueQueue(now = Date.now()) {
  const database = await openLocalDatabase();
  const entries = await database.getAllFromIndex(
    "syncQueue",
    "by-next-attempt",
    IDBKeyRange.upperBound(now),
  );
  database.close();
  return entries;
}

export async function completeQueueEntry(
  resultId: string,
  status: "synced" | "rejected",
  reason?: string,
) {
  const database = await openLocalDatabase();
  await database.delete("syncQueue", resultId);
  database.close();
  await localStore.updateSyncState(resultId, status, reason);
  window.dispatchEvent(new Event(resultsUpdatedEvent));
}

export async function failQueueEntry(entry: SyncQueueEntry, now = Date.now()) {
  const database = await openLocalDatabase();
  const attempts = entry.attempts + 1;
  await database.put("syncQueue", {
    ...entry,
    attempts,
    nextAttemptAt: now + retryDelay(attempts),
  });
  database.close();
}
export async function clearSyncQueue() {
  const database = await openLocalDatabase();
  await database.clear("syncQueue");
  database.close();
}
