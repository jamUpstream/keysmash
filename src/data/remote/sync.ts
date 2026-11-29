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
  return (await currentSession())?.access_token ?? null;
}
async function currentSession() {
  const client = getBrowserSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session ?? null;
}
export const remoteStore = new RemoteStore(accessToken);
let activeFlush: Promise<void> | null = null;

export async function queueResultForCurrentUser(result: Awaited<ReturnType<typeof localStore.saveResult>>) {
  const session = await currentSession();
  if (!session) return;
  await enqueueResult(result, session.user.id);
  window.dispatchEvent(new Event(syncRequestedEvent));
}

async function runSyncQueue() {
  if (!navigator.onLine) return;
  const session = await currentSession();
  if (!session) return;
  for (const entry of await getDueQueue(session.user.id)) {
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
  const session = await currentSession();
  if (!session) return 0;
  const results = await remoteStore.listResults();
  await localStore.importResults(results);
  await Promise.all(results.map((result) =>
    localStore.updateSyncState(
      result.id,
      result.syncState,
      result.syncReason,
      session.user.id,
    ),
  ));
  window.dispatchEvent(new Event(resultsUpdatedEvent));
  return results.length;
}
