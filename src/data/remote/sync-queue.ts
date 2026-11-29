import type { TypingResult } from "@/data/types";
import { localStore } from "@/data/local/local-store";
import { openLocalDatabase, type SyncQueueEntry } from "@/data/local/db";

export const resultsUpdatedEvent = "keysmash-results-updated";
export const syncRequestedEvent = "keysmash-sync-requested";

export function retryDelay(attempts: number) {
  return Math.min(60 * 60_000, 2 ** Math.min(attempts, 11) * 2_000);
}
export function isGuestImportCandidate(result: TypingResult) {
  return result.syncState === "local" && result.syncOwnerId === undefined;
}
export async function enqueueResult(
  result: TypingResult,
  ownerUserId: string,
  now = Date.now(),
) {
  const database = await openLocalDatabase();
  const existing = await database.get("syncQueue", result.id);
  if (existing?.ownerUserId && existing.ownerUserId !== ownerUserId) {
    database.close();
    throw new Error("A queued result cannot be reassigned to another account.");
  }
  const entry: SyncQueueEntry = {
    ...existing,
    resultId: result.id,
    ownerUserId,
    result: { ...result, syncState: "queued", syncOwnerId: ownerUserId },
    attempts: existing?.attempts ?? 0,
    nextAttemptAt: existing?.nextAttemptAt ?? now,
    queuedAt: existing?.queuedAt ?? now,
  };
  await database.put("syncQueue", entry);
  database.close();
  await localStore.updateSyncState(result.id, "queued", undefined, ownerUserId);
}

export async function getDueQueue(ownerUserId: string, now = Date.now()) {
  const database = await openLocalDatabase();
  const entries = await database.getAllFromIndex(
    "syncQueue",
    "by-next-attempt",
    IDBKeyRange.upperBound(now),
  );
  database.close();
  return entries.filter((entry) => entry.ownerUserId === ownerUserId);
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
