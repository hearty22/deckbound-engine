import { RANKS, SUITS, type Card, type Rank } from "./types.js";

/** Point value of a single card in blackjack. Aces count as eleven here. */
const RANK_POINTS: Record<Rank, number> = {
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  "10": 10,
  J: 10,
  Q: 10,
  K: 10,
  A: 11,
};

/** Creates a fresh 52-card deck in a stable order. */
export function createStandardDeck(): Card[] {
  return SUITS.flatMap((suit) =>
    RANKS.map((rank) => ({
      id: `${suit}-${rank}`,
      suit,
      rank,
    })),
  );
}

const STARTER_RANKS: readonly Rank[] = ["2", "3", "4", "5", "6", "7"];

/** Twenty-four cards, ranks 2 through 7 in every suit. The Deckbound starting deck. */
export function createStarterDeck(): Card[] {
  return SUITS.flatMap((suit) =>
    STARTER_RANKS.map((rank) => ({
      id: `${suit}-${rank}`,
      suit,
      rank,
    })),
  );
}

/** Numeric value used for ordering: 2 through 14, with ace high. */
export function rankValue(rank: Rank): number {
  return RANKS.indexOf(rank) + 2;
}

/** Points contributed by a single card, including modifiers. */
export function cardValue(card: Card): number {
  return RANK_POINTS[card.rank] + (card.bonusChips ?? 0);
}
