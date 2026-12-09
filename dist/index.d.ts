declare const SUITS: readonly ["hearts", "diamonds", "clubs", "spades"];
type Suit = (typeof SUITS)[number];
declare const RANKS: readonly ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
type Rank = (typeof RANKS)[number];
declare const SUIT_SYMBOLS: Record<Suit, string>;
interface Card {
    id: string;
    suit: Suit;
    rank: Rank;
    bonusChips?: number;
}
type HandRank = "high-card" | "pair" | "two-pair" | "three-of-a-kind" | "straight" | "flush" | "full-house" | "four-of-a-kind" | "straight-flush";
declare const HAND_RANK_ORDER: readonly HandRank[];
interface HandResult {
    rank: HandRank;
    scoringCards: Card[];
    baseChips: number;
}
interface Relic {
    id: string;
    name: string;
    chips?: number;
    mult?: number;
}
interface ScoreOptions {
    weakSuit?: Suit;
    relics?: readonly Relic[];
}
interface ScoreResult {
    chips: number;
    mult: number;
    damage: number;
    weakCards: number;
}

/** Creates a fresh 52-card deck in a stable order. */
declare function createStandardDeck(): Card[];
/** Numeric value used for straights: 2 through 14, with ace high by default. */
declare function rankValue(rank: Rank): number;
/** Chips contributed by a single card, including modifiers. */
declare function cardChips(card: Card): number;

/** Relative strength of a hand rank. Higher is better. */
declare function handRankValue(rank: HandRank): number;
/**
 * Evaluates exactly five cards and returns the best poker hand.
 * Scoring cards are the cards that contribute chips.
 */
declare function evaluateHand(cards: readonly Card[]): HandResult;

interface Rng {
    /** Float in the interval [0, 1). */
    next(): number;
    /** Integer in the interval [0, maxExclusive). */
    int(maxExclusive: number): number;
    /** Picks one item. Throws on an empty array. */
    pick<T>(items: readonly T[]): T;
    /** Returns a shuffled copy, leaving the input untouched. */
    shuffle<T>(items: readonly T[]): T[];
}
/** xmur3 string hash. Stable across runs and platforms. */
declare function hashSeed(seed: string): number;
/**
 * Creates a deterministic mulberry32 generator.
 * The same seed always produces the same sequence.
 */
declare function createRng(seed: string): Rng;

/**
 * Computes chips, multiplier and damage for a played hand.
 * A weak-suit card adds one point of multiplier per scoring card.
 */
declare function scoreHand(hand: HandResult, options?: ScoreOptions): ScoreResult;

export { HAND_RANK_ORDER, RANKS, SUITS, SUIT_SYMBOLS, cardChips, createRng, createStandardDeck, evaluateHand, handRankValue, hashSeed, rankValue, scoreHand };
export type { Card, HandRank, HandResult, Rank, Relic, Rng, ScoreOptions, ScoreResult, Suit };
