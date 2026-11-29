import { openDB, type DBSchema, type IDBPDatabase } from "idb";

import type { TypingResult } from "../types";

export interface SyncQueueEntry {
  resultId: string;
  ownerUserId: string;
  result: TypingResult;
  attempts: number;
  nextAttemptAt: number;
  queuedAt: number;
}

interface KeysmashDatabase extends DBSchema {
  results: {
    key: string;
    value: TypingResult;
    indexes: {
      "by-completed-at": string;
      "by-mode-key": string;
      "by-test-completed": [string, string];
    };
  };
  syncQueue: {
    key: string;
    value: SyncQueueEntry;
    indexes: { "by-next-attempt": number };
  };
}

export const localDatabaseName = "keysmash";

export function openLocalDatabase(name = localDatabaseName) {
  return openDB<KeysmashDatabase>(name, 2, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        const results = database.createObjectStore("results", { keyPath: "id" });
        results.createIndex("by-completed-at", "completedAt");
        results.createIndex("by-mode-key", "modeKey");
        results.createIndex("by-test-completed", ["testId", "completedAt"], {
          unique: true,
        });
      }
      if (oldVersion < 2) {
        const queue = database.createObjectStore("syncQueue", { keyPath: "resultId" });
        queue.createIndex("by-next-attempt", "nextAttemptAt");
      }
    },
  });
}

export type LocalDatabase = IDBPDatabase<KeysmashDatabase>;
