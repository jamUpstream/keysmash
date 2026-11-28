import { codeWords } from "../word-lists/code";
import { english1k } from "../word-lists/english-1k";
import { english200 } from "../word-lists/english-200";
import { getQuotes, type QuoteLength, type QuoteRecord } from "../word-lists/quotes";
import { createSeededRandom } from "./prng";

export const generatorVersion = 1;

export type WordListId = "english-200" | "english-1k" | "code";

export interface GenerateTargetOptions {
  list: WordListId;
  count: number;
  seed: number;
  punctuation?: boolean;
  numbers?: boolean;
}

const lists: Record<WordListId, readonly string[]> = {
  "english-200": english200,
  "english-1k": english1k,
  code: codeWords,
};

function capitalize(word: string) {
  return word.length === 0 ? word : word[0].toUpperCase() + word.slice(1);
}

function addNumbers(words: string[], seed: number) {
  const random = createSeededRandom(seed ^ 0x6d2b79f5);
  const offset = Math.floor(random.nextFloat() * 7);
  return words.map((word, index) =>
    (index + offset) % 7 === 0
      ? String(10 + Math.floor(random.nextFloat() * 990))
      : word,
  );
}

function addPunctuation(words: string[], seed: number) {
  const random = createSeededRandom(seed ^ 0xa511e9b3);
  const result = [...words];
  let sentenceStart = 0;

  while (sentenceStart < result.length) {
    result[sentenceStart] = capitalize(result[sentenceStart]);
    const sentenceLength = 5 + Math.floor(random.nextFloat() * 5);
    const sentenceEnd = Math.min(result.length - 1, sentenceStart + sentenceLength - 1);
    const ending = random.nextFloat() < 0.15 ? "?" : ".";
    result[sentenceEnd] += ending;

    const commaIndex = sentenceStart + 2 + Math.floor(random.nextFloat() * 3);
    if (commaIndex < sentenceEnd) result[commaIndex] += ",";
    sentenceStart = sentenceEnd + 1;
  }

  return result;
}

export function generateTarget(options: GenerateTargetOptions) {
  if (!Number.isInteger(options.count) || options.count <= 0) {
    throw new RangeError("Target word count must be a positive integer.");
  }
  if (!Number.isInteger(options.seed)) {
    throw new RangeError("Target seeds must be integers.");
  }

  const source = lists[options.list];
  const random = createSeededRandom(options.seed);
  const words: string[] = [];

  for (let index = 0; index < options.count; index += 1) {
    let word = source[Math.floor(random.nextFloat() * source.length)];
    if (word === words.at(-1) && source.length > 1) {
      word = source[(source.indexOf(word) + 1) % source.length];
    }
    words.push(word);
  }

  const numbered = options.numbers ? addNumbers(words, options.seed) : words;
  return Object.freeze(
    options.punctuation ? addPunctuation(numbered, options.seed) : numbered,
  );
}

export function selectQuote(length: QuoteLength, seed: number): QuoteRecord {
  const candidates = getQuotes(length);
  const random = createSeededRandom(seed);
  return candidates[Math.floor(random.nextFloat() * candidates.length)];
}

export function quoteToTarget(quote: QuoteRecord) {
  return Object.freeze(quote.text.split(/\s+/u));
}
