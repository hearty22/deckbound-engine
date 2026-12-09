export interface Rng {
  /** Float in the interval [0, 1). */
  next(): number;
  /** Integer in the interval [0, maxExclusive). */
  int(maxExclusive: number): number;
  /** Picks one item. Throws on an empty array. */
  pick<T>(items: readonly T[]): T;
  /** Returns a shuffled copy, leaving the input untouched. */
  shuffle<T>(items: readonly T[]): T[];
}

/** xmur3 string hash. Stable across runs and platforms. */
export function hashSeed(seed: string): number {
  let h = 1779033703 ^ seed.length;
  for (let index = 0; index < seed.length; index += 1) {
    h = Math.imul(h ^ seed.charCodeAt(index), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Creates a deterministic mulberry32 generator.
 * The same seed always produces the same sequence.
 */
export function createRng(seed: string): Rng {
  let state = hashSeed(seed);

  function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  function int(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new Error("maxExclusive must be a positive integer");
    }
    return Math.floor(next() * maxExclusive);
  }

  function pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error("Cannot pick from an empty array");
    }
    return items[int(items.length)]!;
  }

  function shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swapIndex = int(index + 1);
      const current = copy[index]!;
      copy[index] = copy[swapIndex]!;
      copy[swapIndex] = current;
    }
    return copy;
  }

  return { next, int, pick, shuffle };
}
