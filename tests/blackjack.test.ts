import { describe, expect, it } from "vitest";

import {
  dealerShouldHit,
  handValue,
  isBust,
  isNaturalBlackjack,
  rollCriticalMultiplier,
} from "../src/blackjack.js";
import type { Card, Rank, Suit } from "../src/types.js";

const SUIT_CODES = {
  H: "hearts",
  D: "diamonds",
  C: "clubs",
  S: "spades",
} as const;

type SuitCode = keyof typeof SUIT_CODES;

function card(code: string): Card {
  const suit = SUIT_CODES[code[0] as SuitCode] as Suit | undefined;
  const rank = code.slice(1) as Rank | undefined;
  if (!suit || !rank) {
    throw new Error(`Invalid card code: ${code}`);
  }
  return { id: `${suit}-${rank}-${Math.random()}`, suit, rank };
}

function hand(...codes: string[]): Card[] {
  return codes.map(card);
}

describe("handValue", () => {
  it("adds face cards as ten", () => {
    expect(handValue(hand("HK", "D7")).total).toBe(17);
    expect(handValue(hand("SQ", "CJ")).total).toBe(20);
    expect(handValue(hand("D10", "S9")).total).toBe(19);
  });

  it("counts an ace as eleven when it does not bust", () => {
    const value = handValue(hand("HA", "D6"));
    expect(value.total).toBe(17);
    expect(value.soft).toBe(true);
  });

  it("demotes the ace when eleven would bust", () => {
    const value = handValue(hand("HA", "D6", "S10"));
    expect(value.total).toBe(17);
    expect(value.soft).toBe(false);
  });

  it("handles several aces", () => {
    expect(handValue(hand("HA", "DA")).total).toBe(12);
    expect(handValue(hand("HA", "DA", "S9")).total).toBe(21);
    expect(handValue(hand("HA", "DA", "SA", "DK")).total).toBe(13);
  });

  it("returns zero for an empty hand", () => {
    expect(handValue([]).total).toBe(0);
    expect(handValue([]).soft).toBe(false);
  });
});

describe("hand predicates", () => {
  it("detects a bust", () => {
    expect(isBust(hand("HK", "DQ", "S5"))).toBe(true);
    expect(isBust(hand("HK", "DQ"))).toBe(false);
  });

  it("detects a natural blackjack only on two cards", () => {
    expect(isNaturalBlackjack(hand("HA", "DK"))).toBe(true);
    expect(isNaturalBlackjack(hand("HA", "D9", "S2"))).toBe(false);
    expect(isNaturalBlackjack(hand("HK", "DQ"))).toBe(false);
  });

  it("dealer hits below seventeen and stands on seventeen", () => {
    expect(dealerShouldHit(hand("HK", "D6"))).toBe(true);
    expect(dealerShouldHit(hand("HK", "D7"))).toBe(false);
    expect(dealerShouldHit(hand("HA", "D6"))).toBe(false);
  });
});

describe("rollCriticalMultiplier", () => {
  it("stays between 1.5 and 3.0 with one decimal", () => {
    for (let index = 0; index < 50; index += 1) {
      const value = rollCriticalMultiplier(`seed-${index}`);
      expect(value).toBeGreaterThanOrEqual(1.5);
      expect(value).toBeLessThanOrEqual(3);
      expect(Math.round(value * 10)).toBe(value * 10);
    }
  });

  it("is deterministic for the same seed", () => {
    expect(rollCriticalMultiplier("crit-seed")).toBe(rollCriticalMultiplier("crit-seed"));
  });
});
