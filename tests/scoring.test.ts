import { describe, expect, it } from "vitest";

import { cardValue, createStandardDeck, rankValue } from "../src/cards.js";
import { scoreBlackjackHand } from "../src/scoring.js";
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

describe("card values", () => {
  it("maps ranks to blackjack points", () => {
    expect(cardValue(card("H2"))).toBe(2);
    expect(cardValue(card("H10"))).toBe(10);
    expect(cardValue(card("HJ"))).toBe(10);
    expect(cardValue(card("HQ"))).toBe(10);
    expect(cardValue(card("HK"))).toBe(10);
    expect(cardValue(card("HA"))).toBe(11);
  });

  it("adds bonus chips", () => {
    expect(cardValue({ ...card("HA"), bonusChips: 5 })).toBe(16);
  });

  it("maps ranks to ordering values with ace high", () => {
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

describe("scoreBlackjackHand", () => {
  it("scores the hand total as chips with a table stake multiplier", () => {
    const score = scoreBlackjackHand(hand("HK", "D7"));
    expect(score.chips).toBe(17);
    expect(score.mult).toBe(3);
    expect(score.damage).toBe(51);
    expect(score.critical).toBe(false);
  });

  it("adds two chips per card of the weak suit", () => {
    const score = scoreBlackjackHand(hand("HK", "D7"), { weakSuit: "hearts" });
    expect(score.weakCards).toBe(1);
    expect(score.chips).toBe(19);
    expect(score.damage).toBe(57);
  });

  it("adds relic chips and relic multiplier", () => {
    const score = scoreBlackjackHand(hand("HK", "D7"), {
      relics: [{ id: "lucky-chip", name: "Lucky Chip", chips: 5, mult: 1 }],
      bet: 1,
      stake: 2,
    });
    expect(score.chips).toBe(22);
    expect(score.mult).toBe(4);
    expect(score.damage).toBe(88);
  });

  it("doubles the bet when the player doubles", () => {
    const score = scoreBlackjackHand(hand("HK", "D7"), { bet: 2, stake: 3 });
    expect(score.mult).toBe(6);
    expect(score.damage).toBe(102);
  });

  it("applies the critical multiplier of a natural blackjack", () => {
    const score = scoreBlackjackHand(hand("HA", "DK"), {
      stake: 3,
      critMultiplier: 2.5,
    });
    expect(score.chips).toBe(21);
    expect(score.mult).toBe(7.5);
    expect(score.damage).toBe(158);
    expect(score.critical).toBe(true);
    expect(score.critMultiplier).toBe(2.5);
  });

  it("never drops the stake or bet below one", () => {
    const score = scoreBlackjackHand(hand("H2", "D3"), { bet: 0, stake: 0 });
    expect(score.mult).toBe(1);
    expect(score.damage).toBe(5);
  });
});
