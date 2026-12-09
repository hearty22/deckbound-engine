import { cardChips } from "./cards.js";
import type { HandResult, ScoreOptions, ScoreResult } from "./types.js";

/**
 * Computes chips, multiplier and damage for a played hand.
 * A weak-suit card adds one point of multiplier per scoring card.
 */
export function scoreHand(hand: HandResult, options: ScoreOptions = {}): ScoreResult {
  const cardChipsTotal = hand.scoringCards.reduce((total, card) => total + cardChips(card), 0);
  const relicChips = options.relics?.reduce((total, relic) => total + (relic.chips ?? 0), 0) ?? 0;
  const relicMult = options.relics?.reduce((total, relic) => total + (relic.mult ?? 0), 0) ?? 0;
  const weakCards = options.weakSuit
    ? hand.scoringCards.filter((card) => card.suit === options.weakSuit).length
    : 0;

  const chips = hand.baseChips + cardChipsTotal + relicChips;
  const mult = 1 + weakCards + relicMult;

  return {
    chips,
    mult,
    damage: chips * mult,
    weakCards,
  };
}
