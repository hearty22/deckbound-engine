import { rankValue } from "./cards.js";
import { createRng } from "./rng.js";
import type { Card } from "./types.js";

/** The dealer hits while below this total and stands on it. */
export const DEALER_STANDS_ON = 17;
export const BLACKJACK_TARGET = 21;

export interface HandValue {
  total: number;
  /** True when an ace is still counted as eleven. */
  soft: boolean;
}

/** Base points of a card inside a blackjack hand. Aces start at one. */
function rankPoints(rank: Card["rank"]): number {
  return Math.min(10, rankValue(rank));
}

/**
 * Total value of a blackjack hand.
 * Aces are promoted to eleven only when that does not bust the hand.
 */
export function handValue(cards: readonly Card[]): HandValue {
  let total = 0;
  let aces = 0;

  for (const card of cards) {
    if (card.rank === "A") {
      aces += 1;
      total += 1;
    } else {
      total += rankPoints(card.rank);
    }
  }

  let soft = false;
  if (aces > 0 && total + 10 <= BLACKJACK_TARGET) {
    total += 10;
    soft = true;
  }

  return { total, soft };
}

export function isBust(cards: readonly Card[]): boolean {
  return handValue(cards).total > BLACKJACK_TARGET;
}

/** A natural blackjack is an ace and a ten-value card on the first two cards. */
export function isNaturalBlackjack(cards: readonly Card[]): boolean {
  return cards.length === 2 && handValue(cards).total === BLACKJACK_TARGET;
}

export function dealerShouldHit(cards: readonly Card[]): boolean {
  return handValue(cards).total < DEALER_STANDS_ON;
}

/**
 * Random critical multiplier for a natural blackjack, between 1.5 and 3.0.
 * Deterministic for a given seed so replays stay verifiable.
 */
export function rollCriticalMultiplier(seed: string): number {
  const value = 1.5 + createRng(seed).next() * 1.5;
  return Math.round(value * 10) / 10;
}
