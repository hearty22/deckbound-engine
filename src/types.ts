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

export interface Relic {
  id: string;
  name: string;
  chips?: number;
  mult?: number;
}

export interface ScoreOptions {
  weakSuit?: Suit;
  relics?: readonly Relic[];
  /** Base bet for the round. Doubling raises it. */
  bet?: number;
  /** Stake multiplier of the table, usually derived from the act. */
  stake?: number;
  /** Multiplier applied by a natural blackjack. */
  critMultiplier?: number;
}

export interface ScoreResult {
  chips: number;
  mult: number;
  damage: number;
  weakCards: number;
  critical?: boolean;
  critMultiplier?: number;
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
  /** Number of cards discarded from the player's deck when the dealer wins a round. */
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

export type RoundOutcome = "won" | "pushed" | "lost";

export interface RoundResult {
  outcome: RoundOutcome;
  playerTotal: number;
  dealerTotal: number;
  score?: ScoreResult;
}

export type CombatEvent =
  | { type: "combat-started"; enemyId: string; hand: string[]; dealerUpcard: string }
  | { type: "card-hit"; cardId: string; total: number; soft: boolean }
  | { type: "cards-mulliganed"; cardIds: string[] }
  | { type: "player-stood"; total: number }
  | { type: "player-doubled"; cardId: string; total: number }
  | { type: "player-busted"; total: number }
  | { type: "dealer-revealed"; cardId: string; total: number }
  | { type: "dealer-hit"; cardId: string; total: number }
  | { type: "dealer-busted"; total: number }
  | {
      type: "round-won";
      score: ScoreResult;
      playerTotal: number;
      dealerTotal: number;
      critical: boolean;
    }
  | { type: "round-pushed"; playerTotal: number; dealerTotal: number }
  | { type: "round-lost"; playerTotal: number; dealerTotal: number }
  | { type: "enemy-attacked"; cardsLost: string[]; armorLost?: number }
  | { type: "boss-phase"; phase: number; name: string; modifiers: BossModifierId[] }
  | { type: "enemy-healed"; amount: number }
  | { type: "deck-shuffled" }
  | { type: "combat-won" }
  | { type: "combat-retreated" }
  | { type: "combat-lost" };

/** Player is deciding what to do with the current hand. */
export type RoundPhase = "player" | "resolved";

export interface CombatState {
  seed: string;
  enemy: Enemy;
  enemyHp: number;
  /** Persistent run deck. Losing rounds removes cards from here. */
  deck: Card[];
  /** Player shoe: the cards the player draws from. */
  drawPile: Card[];
  hand: Card[];
  dealerHand: Card[];
  dealerHole: Card | null;
  /** The house plays from its own shoe, so the player deck stays a life bar. */
  dealerShoe: Card[];
  discardPile: Card[];
  dealerDiscard: Card[];
  relics: Relic[];
  roundsLeft: number;
  mulligansLeft: number;
  bet: number;
  /** Stake multiplier of the table, derived from the act. */
  stake: number;
  armor: number;
  enemyArmor: number;
  phase: number;
  modifiers: BossModifierId[];
  status: CombatStatus;
  turn: number;
  roundPhase: RoundPhase;
  lastRound: RoundResult | null;
  events: CombatEvent[];
}

export interface StartCombatOptions {
  deck: readonly Card[];
  enemy: Enemy;
  seed: string;
  rounds?: number;
  mulligans?: number;
  armor?: number;
  relics?: readonly Relic[];
  stake?: number;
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
  | { type: "hit" }
  | { type: "stand" }
  | { type: "double" }
  | { type: "mulligan" }
  | { type: "deal" }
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
