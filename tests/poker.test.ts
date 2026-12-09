import { describe, expect, it } from "vitest";

import { evaluateHand, handRankValue } from "../src/poker.js";
import { createStandardDeck, createStarterDeck } from "../src/cards.js";
import type { Card, Rank, Suit } from "../src/types.js";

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

describe("createStandardDeck", () => {
  it("creates 52 unique cards", () => {
    const deck = createStandardDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((item) => item.id)).size).toBe(52);
  });

  it("has four suits and thirteen ranks", () => {
    const deck = createStandardDeck();
    const suits = new Set<Suit>(deck.map((item) => item.suit));
    const ranks = new Set<Rank>(deck.map((item) => item.rank));
    expect(suits.size).toBe(4);
    expect(ranks.size).toBe(13);
  });
});

describe("createStarterDeck", () => {
  it("creates twenty-four unique cards from ranks 2 through 7", () => {
    const deck = createStarterDeck();
    expect(deck).toHaveLength(24);
    expect(new Set(deck.map((item) => item.id)).size).toBe(24);
    expect(new Set(deck.map((item) => item.rank))).toEqual(
      new Set<Rank>(["2", "3", "4", "5", "6", "7"]),
    );
    expect(new Set(deck.map((item) => item.suit)).size).toBe(4);
  });
});

describe("evaluateHand", () => {
  it("detects high card and scores only the highest card", () => {
    const result = evaluateHand(hand("H2", "D7", "C9", "SJ", "HK"));
    expect(result.rank).toBe("high-card");
    expect(result.baseChips).toBe(5);
    expect(result.scoringCards.map((item) => item.id)).toEqual(["hearts-K"]);
  });

  it("detects a pair", () => {
    const result = evaluateHand(hand("HA", "SA", "D7", "C9", "SJ"));
    expect(result.rank).toBe("pair");
    expect(result.baseChips).toBe(10);
    expect(result.scoringCards).toHaveLength(2);
  });

  it("detects two pair", () => {
    const result = evaluateHand(hand("HA", "SA", "DK", "CK", "C2"));
    expect(result.rank).toBe("two-pair");
    expect(result.baseChips).toBe(20);
    expect(result.scoringCards).toHaveLength(4);
  });

  it("detects three of a kind", () => {
    const result = evaluateHand(hand("H7", "S7", "D7", "C3", "S9"));
    expect(result.rank).toBe("three-of-a-kind");
    expect(result.baseChips).toBe(30);
    expect(result.scoringCards).toHaveLength(3);
  });

  it("detects a straight", () => {
    const result = evaluateHand(hand("H5", "D6", "C7", "S8", "H9"));
    expect(result.rank).toBe("straight");
    expect(result.baseChips).toBe(30);
  });

  it("detects the wheel straight", () => {
    const result = evaluateHand(hand("HA", "D2", "C3", "S4", "H5"));
    expect(result.rank).toBe("straight");
  });

  it("detects a flush", () => {
    const result = evaluateHand(hand("H2", "H7", "H9", "HJ", "HK"));
    expect(result.rank).toBe("flush");
    expect(result.baseChips).toBe(35);
    expect(result.scoringCards).toHaveLength(5);
  });

  it("detects a full house", () => {
    const result = evaluateHand(hand("H3", "S3", "D3", "CK", "SK"));
    expect(result.rank).toBe("full-house");
    expect(result.baseChips).toBe(40);
    expect(result.scoringCards).toHaveLength(5);
  });

  it("detects four of a kind", () => {
    const result = evaluateHand(hand("H4", "S4", "D4", "C4", "S9"));
    expect(result.rank).toBe("four-of-a-kind");
    expect(result.baseChips).toBe(60);
    expect(result.scoringCards).toHaveLength(4);
  });

  it("detects a straight flush", () => {
    const result = evaluateHand(hand("H5", "H6", "H7", "H8", "H9"));
    expect(result.rank).toBe("straight-flush");
    expect(result.baseChips).toBe(100);
  });

  it("detects a royal flush as a straight flush", () => {
    const result = evaluateHand(hand("H10", "HJ", "HQ", "HK", "HA"));
    expect(result.rank).toBe("straight-flush");
  });

  it("ranks a full house above a flush", () => {
    const fullHouse = evaluateHand(hand("H3", "S3", "D3", "CK", "SK"));
    const flush = evaluateHand(hand("H2", "H7", "H9", "HJ", "HK"));
    expect(handRankValue(fullHouse.rank)).toBeGreaterThan(handRankValue(flush.rank));
  });

  it("detects a pair with two cards", () => {
    const result = evaluateHand(hand("HA", "SA"));
    expect(result.rank).toBe("pair");
    expect(result.scoringCards).toHaveLength(2);
  });

  it("detects three of a kind with three cards", () => {
    const result = evaluateHand(hand("H7", "S7", "D7"));
    expect(result.rank).toBe("three-of-a-kind");
  });

  it("detects two pair with four cards", () => {
    const result = evaluateHand(hand("HA", "SA", "DK", "CK"));
    expect(result.rank).toBe("two-pair");
    expect(result.scoringCards).toHaveLength(4);
  });

  it("detects four of a kind with four cards", () => {
    const result = evaluateHand(hand("H4", "S4", "D4", "C4"));
    expect(result.rank).toBe("four-of-a-kind");
  });

  it("treats a single card as high card", () => {
    const result = evaluateHand(hand("HK"));
    expect(result.rank).toBe("high-card");
    expect(result.scoringCards.map((item) => item.id)).toEqual(["hearts-K"]);
  });

  it("rejects empty hands and more than five cards", () => {
    expect(() => evaluateHand([])).toThrow("between one and five");
    expect(() => evaluateHand(hand("H2", "H3", "H4", "H5", "H6", "H7"))).toThrow(
      "between one and five",
    );
  });

  it("rejects duplicate card ids", () => {
    expect(() => evaluateHand(hand("HA", "HA", "D7", "C9", "SJ"))).toThrow("unique");
  });
});
