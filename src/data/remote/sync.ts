import { localStore } from "@/data/local/local-store";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";

import { RemoteStore } from "./remote-store";
import {
  completeQueueEntry,
  enqueueResult,
  failQueueEntry,
  getDueQueue,
  resultsUpdatedEvent,
  syncRequestedEvent,
} from "./sync-queue";

async function accessToken() {
  const client = getBrowserSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}
export const remoteStore = new RemoteStore(accessToken);
let activeFlush: Promise<void> | null = null;

export async function queueResultForCurrentUser(result: Awaited<ReturnType<typeof localStore.saveResult>>) {
  if (!(await accessToken())) return;
  await enqueueResult(result);
  window.dispatchEvent(new Event(syncRequestedEvent));
}

async function runSyncQueue() {
  if (!navigator.onLine || !(await accessToken())) return;
  for (const entry of await getDueQueue()) {
    try {
      const synced = await remoteStore.saveResult(entry.result);
      await completeQueueEntry(
        entry.resultId,
        synced.syncState === "rejected" ? "rejected" : "synced",
        synced.syncReason,
      );
    } catch {
      await failQueueEntry(entry);
      break;
    }
  }
}

export function flushSyncQueue() {
  activeFlush ??= runSyncQueue().finally(() => {
    activeFlush = null;
  });
  return activeFlush;
}

export async function mergeRemoteHistory() {
  const results = await remoteStore.listResults();
  await localStore.importResults(results);
  window.dispatchEvent(new Event(resultsUpdatedEvent));
  return results.length;
}
