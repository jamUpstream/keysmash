export const testsStartedStorageKey = "keysmash.tests-started";

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function readTestsStarted(storage: StorageLike = localStorage) {
  try {
    const value = Number(storage.getItem(testsStartedStorageKey));
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function recordTestStarted(storage: StorageLike = localStorage) {
  const next = readTestsStarted(storage) + 1;
  try {
    storage.setItem(testsStartedStorageKey, String(next));
  } catch {
    return readTestsStarted(storage);
  }
  return next;
}

export function clearTestsStarted(storage: StorageLike = localStorage) {
  try {
    storage.removeItem(testsStartedStorageKey);
  } catch {
    // Storage can be unavailable in private browsing modes.
  }
}
