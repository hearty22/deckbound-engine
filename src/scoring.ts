import { handValue } from "./blackjack.js";
import type { Card, ScoreOptions, ScoreResult } from "./types.js";

/** Extra chips per card of the boss weak suit held in the final hand. */
export const WEAK_SUIT_BONUS = 2;

/**
 * Turns a finished blackjack hand into damage.
 * Chips come from the hand total, the weak suit and relics.
 * The multiplier is the bet times the table stake, boosted by a critical hit.
 */
export function scoreBlackjackHand(
  cards: readonly Card[],
  options: ScoreOptions = {},
): ScoreResult {
  const hand = handValue(cards);
  const bet = Math.max(1, options.bet ?? 1);
  const stake = Math.max(1, options.stake ?? 3);
  const critMultiplier = Math.max(1, options.critMultiplier ?? 1);

  const relicChips = options.relics?.reduce((total, relic) => total + (relic.chips ?? 0), 0) ?? 0;
  const relicMult = options.relics?.reduce((total, relic) => total + (relic.mult ?? 0), 0) ?? 0;
  const weakCards = options.weakSuit
    ? cards.filter((card) => card.suit === options.weakSuit).length
    : 0;

  const chips = hand.total + weakCards * WEAK_SUIT_BONUS + relicChips;
  const mult = Math.round((bet + relicMult) * stake * critMultiplier * 10) / 10;
  const damage = Math.round(chips * mult);

  return {
    chips,
    mult,
    damage,
    weakCards,
    critical: critMultiplier > 1,
    critMultiplier,
  };
}
