import { describe, expect, it } from "vitest";

import { createRng, hashSeed } from "../src/rng.js";

describe("createRng", () => {
  it("produces the same sequence for the same seed", () => {
    const first = createRng("run-42");
    const second = createRng("run-42");
    const firstValues = Array.from({ length: 8 }, () => first.next());
    const secondValues = Array.from({ length: 8 }, () => second.next());
    expect(firstValues).toEqual(secondValues);
  });

  it("produces different sequences for different seeds", () => {
    const first = createRng("run-42");
    const second = createRng("run-43");
    expect(first.next()).not.toBe(second.next());
  });

  it("keeps ints inside the requested range", () => {
    const rng = createRng("range");
    for (let index = 0; index < 100; index += 1) {
      const value = rng.int(10);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(10);
      expect(Number.isInteger(value)).toBe(true);
    }
  });

  it("rejects invalid int ranges", () => {
    const rng = createRng("invalid");
    expect(() => rng.int(0)).toThrow("positive integer");
    expect(() => rng.int(-1)).toThrow("positive integer");
  });

  it("shuffles deterministically without mutating the input", () => {
    const input = Array.from({ length: 12 }, (_, index) => index);
    const first = createRng("shuffle").shuffle(input);
    const second = createRng("shuffle").shuffle(input);
    expect(first).toEqual(second);
    expect(input).toEqual(Array.from({ length: 12 }, (_, index) => index));
    expect([...first].sort((left, right) => left - right)).toEqual(input);
  });

  it("picks from a non-empty array", () => {
    const rng = createRng("pick");
    expect(["a", "b", "c"]).toContain(rng.pick(["a", "b", "c"]));
  });

  it("rejects picking from an empty array", () => {
    const rng = createRng("empty");
    expect(() => rng.pick([])).toThrow("empty array");
  });
});

describe("hashSeed", () => {
  it("is stable for the same input", () => {
    expect(hashSeed("deckbound")).toBe(hashSeed("deckbound"));
  });

  it("changes with the input", () => {
    expect(hashSeed("deckbound")).not.toBe(hashSeed("deckbound-2"));
  });
});
