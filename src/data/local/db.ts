import { openDB, type DBSchema, type IDBPDatabase } from "idb";

import type { TypingResult } from "../types";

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
}

export const localDatabaseName = "keysmash";

export function openLocalDatabase(name = localDatabaseName) {
  return openDB<KeysmashDatabase>(name, 1, {
    upgrade(database) {
      const results = database.createObjectStore("results", { keyPath: "id" });
      results.createIndex("by-completed-at", "completedAt");
      results.createIndex("by-mode-key", "modeKey");
      results.createIndex("by-test-completed", ["testId", "completedAt"], {
        unique: true,
      });
    },
  });
}

export type LocalDatabase = IDBPDatabase<KeysmashDatabase>;
