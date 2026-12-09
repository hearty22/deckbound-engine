import { describe, expect, it } from "vitest";

import { cardChips, createStandardDeck, rankValue } from "../src/cards.js";
import { evaluateHand } from "../src/poker.js";
import { scoreHand } from "../src/scoring.js";
import type { Card, Rank } from "../src/types.js";

const SUIT_CODES = {
  H: "hearts",
  D: "diamonds",
  C: "clubs",
  S: "spades",
} as const;

type SuitCode = keyof typeof SUIT_CODES;

function card(code: string): Card {
  const suit = SUIT_CODES[code[0] as SuitCode];
  const rank = code.slice(1) as Rank;
  if (!suit || !rank) {
    throw new Error(`Invalid card code: ${code}`);
  }
  return { id: `${suit}-${rank}`, suit, rank };
}

function hand(...codes: string[]): Card[] {
  return codes.map(card);
}

describe("card values", () => {
  it("maps ranks to chips", () => {
    expect(cardChips(card("H2"))).toBe(2);
    expect(cardChips(card("H10"))).toBe(10);
    expect(cardChips(card("HJ"))).toBe(10);
    expect(cardChips(card("HA"))).toBe(11);
  });

  it("adds bonus chips", () => {
    expect(cardChips({ ...card("HA"), bonusChips: 5 })).toBe(16);
  });

  it("maps ranks to straight values with ace high", () => {
    expect(rankValue("2")).toBe(2);
    expect(rankValue("10")).toBe(10);
    expect(rankValue("K")).toBe(13);
    expect(rankValue("A")).toBe(14);
  });

  it("creates a stable deck order", () => {
    const deck = createStandardDeck();
    expect(deck[0]?.id).toBe("hearts-2");
    expect(deck.at(-1)?.id).toBe("spades-A");
  });
});

describe("scoreHand", () => {
  it("scores a pair of aces", () => {
    const result = evaluateHand(hand("HA", "SA", "D7", "C9", "SJ"));
    const score = scoreHand(result);
    expect(score.chips).toBe(10 + 11 + 11);
    expect(score.mult).toBe(1);
    expect(score.damage).toBe(32);
  });

  it("adds one multiplier per weak-suit scoring card", () => {
    const result = evaluateHand(hand("HA", "SA", "D7", "C9", "SJ"));
    const score = scoreHand(result, { weakSuit: "hearts" });
    expect(score.weakCards).toBe(1);
    expect(score.mult).toBe(2);
    expect(score.damage).toBe(64);
  });

  it("ignores weak kickers that do not score", () => {
    const result = evaluateHand(hand("HA", "SA", "HK", "C9", "SJ"));
    const score = scoreHand(result, { weakSuit: "hearts" });
    expect(score.weakCards).toBe(1);
    expect(score.mult).toBe(2);
  });

  it("adds relic chips and multiplier", () => {
    const result = evaluateHand(hand("HA", "SA", "D7", "C9", "SJ"));
    const score = scoreHand(result, {
      weakSuit: "spades",
      relics: [{ id: "lucky-chip", name: "Lucky Chip", chips: 10, mult: 1 }],
    });
    expect(score.chips).toBe(42);
    expect(score.mult).toBe(3);
    expect(score.damage).toBe(126);
  });

  it("scores a straight with all five cards", () => {
    const result = evaluateHand(hand("H5", "D6", "C7", "S8", "H9"));
    const score = scoreHand(result);
    expect(score.chips).toBe(30 + 5 + 6 + 7 + 8 + 9);
    expect(score.damage).toBe(65);
  });
});
