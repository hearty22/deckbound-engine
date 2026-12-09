import { rankValue } from "./cards.js";
import { HAND_RANK_ORDER, type Card, type HandRank, type HandResult } from "./types.js";

const BASE_CHIPS: Record<HandRank, number> = {
  "high-card": 5,
  pair: 10,
  "two-pair": 20,
  "three-of-a-kind": 30,
  straight: 30,
  flush: 35,
  "full-house": 40,
  "four-of-a-kind": 60,
  "straight-flush": 100,
};

/** Relative strength of a hand rank. Higher is better. */
export function handRankValue(rank: HandRank): number {
  return HAND_RANK_ORDER.indexOf(rank);
}

/**
 * Evaluates one to five cards and returns the best poker hand.
 * Straights, flushes, full houses and straight flushes require five cards.
 * Scoring cards are the cards that contribute chips.
 */
export function evaluateHand(cards: readonly Card[]): HandResult {
  if (cards.length < 1 || cards.length > 5) {
    throw new Error("evaluateHand requires between one and five cards");
  }
  if (new Set(cards.map((card) => card.id)).size !== cards.length) {
    throw new Error("Cards must be unique");
  }

  const groupsByRank = new Map<string, Card[]>();
  for (const card of cards) {
    const group = groupsByRank.get(card.rank) ?? [];
    group.push(card);
    groupsByRank.set(card.rank, group);
  }

  const groups = [...groupsByRank.values()].sort((left, right) => {
    if (left.length !== right.length) {
      return right.length - left.length;
    }
    return rankValue(right[0]!.rank) - rankValue(left[0]!.rank);
  });
  const counts = groups.map((group) => group.length);

  let rank: HandRank;
  let scoringCards: Card[];

  if (cards.length === 5) {
    const firstSuit = cards[0]!.suit;
    const isFlush = cards.every((card) => card.suit === firstSuit);
    const values = cards.map((card) => rankValue(card.rank)).sort((left, right) => left - right);
    const uniqueValues = [...new Set(values)];
    const isWheel = uniqueValues.length === 5 && uniqueValues.join(",") === "2,3,4,5,14";
    const isStraight = uniqueValues.length === 5 && (values[4]! - values[0]! === 4 || isWheel);

    if (isStraight && isFlush) {
      rank = "straight-flush";
      scoringCards = [...cards];
    } else if (counts[0] === 4) {
      rank = "four-of-a-kind";
      scoringCards = [...groups[0]!];
    } else if (counts[0] === 3 && counts[1] === 2) {
      rank = "full-house";
      scoringCards = [...cards];
    } else if (isFlush) {
      rank = "flush";
      scoringCards = [...cards];
    } else if (isStraight) {
      rank = "straight";
      scoringCards = [...cards];
    } else if (counts[0] === 3) {
      rank = "three-of-a-kind";
      scoringCards = [...groups[0]!];
    } else if (counts[0] === 2 && counts[1] === 2) {
      rank = "two-pair";
      scoringCards = [...groups[0]!, ...groups[1]!];
    } else if (counts[0] === 2) {
      rank = "pair";
      scoringCards = [...groups[0]!];
    } else {
      rank = "high-card";
      const highest = [...cards].sort(
        (left, right) => rankValue(right.rank) - rankValue(left.rank),
      )[0]!;
      scoringCards = [highest];
    }
  } else if (counts[0] === 4) {
    rank = "four-of-a-kind";
    scoringCards = [...groups[0]!];
  } else if (counts[0] === 3) {
    rank = "three-of-a-kind";
    scoringCards = [...groups[0]!];
  } else if (counts[0] === 2 && counts[1] === 2) {
    rank = "two-pair";
    scoringCards = [...groups[0]!, ...groups[1]!];
  } else if (counts[0] === 2) {
    rank = "pair";
    scoringCards = [...groups[0]!];
  } else {
    rank = "high-card";
    const highest = [...cards].sort(
      (left, right) => rankValue(right.rank) - rankValue(left.rank),
    )[0]!;
    scoringCards = [highest];
  }

  return {
    rank,
    scoringCards,
    baseChips: BASE_CHIPS[rank],
  };
}
