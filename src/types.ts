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

export interface Enemy {
  id: string;
  name: string;
  maxHp: number;
  /** Number of cards discarded from the player's deck when the enemy attacks. */
  attack: number;
  weakSuit: Suit;
  rewardChips: number;
}

export type CombatStatus = "active" | "won" | "retreated" | "lost";

export type CombatEvent =
  | { type: "combat-started"; enemyId: string; hand: string[] }
  | { type: "hand-played"; handRank: HandRank; score: ScoreResult; cardIds: string[] }
  | { type: "enemy-attacked"; cardsLost: string[] }
  | { type: "cards-discarded"; cardIds: string[] }
  | { type: "combat-won" }
  | { type: "combat-retreated" }
  | { type: "combat-lost" };

export interface CombatState {
  seed: string;
  enemy: Enemy;
  enemyHp: number;
  /** Persistent run deck. Enemy attacks remove cards from here. */
  deck: Card[];
  drawPile: Card[];
  hand: Card[];
  discardPile: Card[];
  relics: Relic[];
  handsLeft: number;
  discardsLeft: number;
  status: CombatStatus;
  turn: number;
  events: CombatEvent[];
}

export interface StartCombatOptions {
  deck: readonly Card[];
  enemy: Enemy;
  seed: string;
  hands?: number;
  discards?: number;
  relics?: readonly Relic[];
}

export type RoomType = "combat" | "elite" | "shop" | "rest" | "boss";

export interface Room {
  id: string;
  type: RoomType;
  name: string;
  enemyId?: string;
}

export type RunStatus = "active" | "won" | "lost";

export type ShopItemKind = "card" | "relic" | "heal";

export interface ShopItem {
  id: string;
  kind: ShopItemKind;
  name: string;
  description: string;
  price: number;
  sold: boolean;
  card?: Card;
  relic?: Relic;
  healAmount?: number;
}

export interface Reward {
  id: string;
  card: Card;
}

export type RunEvent =
  | { type: "run-started"; seed: string }
  | { type: "room-entered"; roomId: string; roomName: string }
  | { type: "shop-entered"; itemIds: string[] }
  | { type: "item-bought"; itemId: string; price: number }
  | { type: "reward-claimed"; cardId: string }
  | { type: "reward-skipped" }
  | { type: "rest-used"; healed: number }
  | { type: "combat-won"; enemyId: string; rewardChips: number }
  | { type: "combat-retreated"; enemyId: string }
  | { type: "run-won" }
  | { type: "run-lost" };

export interface RunState {
  seed: string;
  deck: Card[];
  relics: Relic[];
  chips: number;
  totalChipsEarned: number;
  roomIndex: number;
  rooms: Room[];
  roomEntered: boolean;
  currentCombat: CombatState | null;
  shop: ShopItem[] | null;
  pendingReward: Reward[] | null;
  restUsed: boolean;
  status: RunStatus;
  events: RunEvent[];
}

export interface CreateRunOptions {
  seed: string;
  deck?: readonly Card[];
  relics?: readonly Relic[];
  rooms?: readonly Room[];
}

export type RunAction =
  | { type: "enter" }
  | { type: "play"; cardIds: string[] }
  | { type: "discard"; cardIds: string[] }
  | { type: "retreat" }
  | { type: "buy"; itemId: string }
  | { type: "rest" }
  | { type: "claim"; rewardId: string }
  | { type: "skip" }
  | { type: "advance" };

export interface RunLog {
  version: 1;
  seed: string;
  engineVersion: string;
  actions: RunAction[];
}

export interface RunScore {
  score: number;
  status: RunStatus;
  totalChipsEarned: number;
  deckSize: number;
  roomsCleared: number;
  relics: number;
}
