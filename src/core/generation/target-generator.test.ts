import { describe, expect, it } from "vitest";

import { codeWords } from "../word-lists/code";
import { english1k } from "../word-lists/english-1k";
import { english200 } from "../word-lists/english-200";
import { getQuotes, quotes } from "../word-lists/quotes";
import { createSeededRandom } from "./prng";
import {
  generateTarget,
  generatorVersion,
  quoteToTarget,
  selectQuote,
} from "./target-generator";

function fingerprint(words: readonly string[]) {
  let hash = 0x811c9dc5;
  for (const character of words.join("\n")) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

describe("deterministic generation", () => {
  it("pins the generator contract version", () => {
    expect(generatorVersion).toBe(1);
  });

  it("produces a stable seeded random sequence", () => {
    const random = createSeededRandom(42);
    expect([random.nextUint32(), random.nextUint32(), random.nextUint32()]).toEqual([
      1369506609, 1227121042, 1742610489,
    ]);
  });

  it("repeats a target from the same complete input", () => {
    const options = {
      list: "english-200" as const,
      count: 12,
      seed: 1234,
      punctuation: true,
      numbers: true,
    };
    expect(generateTarget(options)).toEqual(generateTarget(options));
    expect(generateTarget(options)).not.toEqual(
      generateTarget({ ...options, seed: 1235 }),
    );
  });

  it("applies deterministic number and punctuation transforms after selection", () => {
    const plain = generateTarget({ list: "code", count: 20, seed: 81 });
    const transformed = generateTarget({
      list: "code",
      count: 20,
      seed: 81,
      punctuation: true,
      numbers: true,
    });

    expect(plain).toHaveLength(20);
    expect(transformed.some((word) => /\d/u.test(word))).toBe(true);
    expect(transformed.some((word) => /[,.?]$/u.test(word))).toBe(true);
    expect(transformed[0][0]).toBe(transformed[0][0].toUpperCase());
  });
});

describe("original KEYSMASH language data", () => {
  it("ships stable, unique word lists at their promised sizes", () => {
    expect(english200).toHaveLength(200);
    expect(new Set(english200).size).toBe(english200.length);
    expect(english1k).toHaveLength(1_000);
    expect(new Set(english1k).size).toBe(english1k.length);
    expect(codeWords.length).toBeGreaterThanOrEqual(90);
    expect(new Set(codeWords).size).toBe(codeWords.length);

    expect({
      english200: fingerprint(english200),
      english1k: fingerprint(english1k),
      code: fingerprint(codeWords),
    }).toEqual({
      english200: "2ec61399",
      english1k: "bcfd9864",
      code: "38279284",
    });
  });

  it("includes 60 unique original quotes split evenly by length", () => {
    expect(quotes).toHaveLength(60);
    expect(new Set(quotes.map((quote) => quote.id)).size).toBe(60);
    expect(new Set(quotes.map((quote) => quote.text)).size).toBe(60);
    expect(getQuotes("short")).toHaveLength(20);
    expect(getQuotes("medium")).toHaveLength(20);
    expect(getQuotes("long")).toHaveLength(20);
  });

  it("selects and tokenizes quotes deterministically", () => {
    const first = selectQuote("medium", 88);
    expect(selectQuote("medium", 88)).toEqual(first);
    expect(quoteToTarget(first).join(" ")).toBe(first.text);
  });
});
