export interface SeededRandom {
  nextUint32(): number;
  nextFloat(): number;
}

export function createSeededRandom(seed: number): SeededRandom {
  if (!Number.isInteger(seed)) {
    throw new RangeError("PRNG seeds must be integers.");
  }

  let state = (seed ^ 0x9e3779b9) >>> 0;

  const nextUint32 = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>>= 0);
  };

  return {
    nextUint32,
    nextFloat: () => nextUint32() / 0x1_0000_0000,
  };
}
