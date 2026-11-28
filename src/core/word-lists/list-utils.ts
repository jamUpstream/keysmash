export function makeWordList(source: string) {
  return Object.freeze(source.trim().split(/\s+/u));
}
