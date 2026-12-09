export const SUITS = ["hearts", "diamonds", "clubs", "spades"] as const;
export type Suit = (typeof SUITS)[number];

export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;
export type Rank = (typeof RANKS)[number];

export const SUIT_SYMBOLS: Record<Suit, string> = {
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
  spades: "♠",
};

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  bonusChips?: number;
}

export type HandRank =
  | "high-card"
  | "pair"
  | "two-pair"
  | "three-of-a-kind"
  | "straight"
  | "flush"
  | "full-house"
  | "four-of-a-kind"
  | "straight-flush";

export const HAND_RANK_ORDER: readonly HandRank[] = [
  "high-card",
  "pair",
  "two-pair",
  "three-of-a-kind",
  "straight",
  "flush",
  "full-house",
  "four-of-a-kind",
  "straight-flush",
];

export interface HandResult {
  rank: HandRank;
  scoringCards: Card[];
  baseChips: number;
}

export interface Relic {
  id: string;
  name: string;
  chips?: number;
  mult?: number;
}

export interface ScoreOptions {
  weakSuit?: Suit;
  relics?: readonly Relic[];
}

export interface ScoreResult {
  chips: number;
  mult: number;
  damage: number;
  weakCards: number;
}
