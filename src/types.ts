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

export type EnemyRank = "rank1" | "rank2" | "rank3" | "elite" | "boss";

export type BossModifierId =
  "armored" | "enraged" | "taxing" | "regenerating" | "shuffler" | "suit-shift" | "greedy";

export interface BossModifier {
  id: BossModifierId;
  name: string;
  description: string;
}

export interface BossPhase {
  threshold: number;
  name: string;
  modifiers: BossModifierId[];
  attackBonus?: number;
  weakSuit?: Suit;
}

export interface Enemy {
  id: string;
  name: string;
  maxHp: number;
  /** Number of cards discarded from the player's deck when the enemy attacks. */
  attack: number;
  weakSuit: Suit;
  rewardChips: number;
  rank?: EnemyRank;
  /** Boss visual family. */
  archetype?: string;
  modifiers?: BossModifierId[];
  phases?: BossPhase[];
}

export type CombatStatus = "active" | "won" | "retreated" | "lost";

export type CombatEvent =
  | { type: "combat-started"; enemyId: string; hand: string[] }
  | { type: "hand-played"; handRank: HandRank; score: ScoreResult; cardIds: string[] }
  | { type: "enemy-attacked"; cardsLost: string[]; armorLost?: number }
  | { type: "boss-phase"; phase: number; name: string; modifiers: BossModifierId[] }
  | { type: "enemy-healed"; amount: number }
  | { type: "deck-shuffled" }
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
  armor: number;
  enemyArmor: number;
  phase: number;
  modifiers: BossModifierId[];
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
  armor?: number;
  relics?: readonly Relic[];
}

export type RoomType = "combat" | "elite" | "shop" | "rest" | "event" | "boss";

export interface Room {
  id: string;
  type: RoomType;
  name: string;
  enemyId?: string;
  enemy?: Enemy;
  eventId?: string;
  /** Row and column place the room on the act map. */
  row?: number;
  column?: number;
  /** Rooms reachable after this one. A room with no exits ends the act. */
  next?: string[];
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

export type EventEffect =
  | { type: "chips"; amount: number }
  | { type: "heal"; amount: number }
  | { type: "add-card"; count: number }
  | { type: "remove-card"; count: number }
  | { type: "relic" }
  | { type: "armor"; amount: number }
  | { type: "nothing" };

export interface EventOption {
  id: string;
  label: string;
  description: string;
  effects: EventEffect[];
  /** Minimum chips required to pick this option. */
  requiresChips?: number;
}

export interface GameEvent {
  id: string;
  title: string;
  body: string;
  options: EventOption[];
}

export interface EventOutcome {
  message: string;
  effects: string[];
}

export interface CurrentEvent {
  eventId: string;
  resolved: boolean;
  outcome: EventOutcome | null;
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
  | { type: "room-chosen"; roomId: string }
  | { type: "event-resolved"; eventId: string; optionId: string }
  | { type: "act-completed"; act: number }
  | { type: "run-won" }
  | { type: "run-lost" };

export interface RunState {
  seed: string;
  deck: Card[];
  relics: Relic[];
  chips: number;
  totalChipsEarned: number;
  act: number;
  armor: number;
  endless: boolean;
  roomIndex: number;
  rooms: Room[];
  roomEntered: boolean;
  /** True when the current room is complete and the player must pick an exit. */
  pendingChoice: boolean;
  visitedRoomIds: string[];
  clearedRoomIds: string[];
  currentCombat: CombatState | null;
  currentEvent: CurrentEvent | null;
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
  endless?: boolean;
}

export type RunAction =
  | { type: "enter" }
  | { type: "choose"; roomId: string }
  | { type: "play"; cardIds: string[] }
  | { type: "discard"; cardIds: string[] }
  | { type: "retreat" }
  | { type: "buy"; itemId: string }
  | { type: "rest" }
  | { type: "event"; optionId: string }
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
  act: number;
}
