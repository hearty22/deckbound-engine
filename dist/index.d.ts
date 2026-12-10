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
interface Relic {
    id: string;
    name: string;
    chips?: number;
    mult?: number;
}
interface ScoreOptions {
    weakSuit?: Suit;
    relics?: readonly Relic[];
    /** Base bet for the round. Doubling raises it. */
    bet?: number;
    /** Stake multiplier of the table, usually derived from the act. */
    stake?: number;
    /** Multiplier applied by a natural blackjack. */
    critMultiplier?: number;
}
interface ScoreResult {
    chips: number;
    mult: number;
    damage: number;
    weakCards: number;
    critical?: boolean;
    critMultiplier?: number;
}
type EnemyRank = "rank1" | "rank2" | "rank3" | "elite" | "boss";
type BossModifierId = "armored" | "enraged" | "taxing" | "regenerating" | "shuffler" | "suit-shift" | "greedy";
interface BossModifier {
    id: BossModifierId;
    name: string;
    description: string;
}
interface BossPhase {
    threshold: number;
    name: string;
    modifiers: BossModifierId[];
    attackBonus?: number;
    weakSuit?: Suit;
}
interface Enemy {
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
type CombatStatus = "active" | "won" | "retreated" | "lost";
type RoundOutcome = "won" | "pushed" | "lost";
interface RoundResult {
    outcome: RoundOutcome;
    playerTotal: number;
    dealerTotal: number;
    score?: ScoreResult;
}
type CombatEvent = {
    type: "combat-started";
    enemyId: string;
    hand: string[];
    dealerUpcard: string;
} | {
    type: "card-hit";
    cardId: string;
    total: number;
    soft: boolean;
} | {
    type: "cards-mulliganed";
    cardIds: string[];
} | {
    type: "player-stood";
    total: number;
} | {
    type: "player-doubled";
    cardId: string;
    total: number;
} | {
    type: "player-busted";
    total: number;
} | {
    type: "dealer-revealed";
    cardId: string;
    total: number;
} | {
    type: "dealer-hit";
    cardId: string;
    total: number;
} | {
    type: "dealer-busted";
    total: number;
} | {
    type: "round-won";
    score: ScoreResult;
    playerTotal: number;
    dealerTotal: number;
    critical: boolean;
} | {
    type: "round-pushed";
    playerTotal: number;
    dealerTotal: number;
} | {
    type: "round-lost";
    playerTotal: number;
    dealerTotal: number;
} | {
    type: "enemy-attacked";
    cardsLost: string[];
    armorLost?: number;
} | {
    type: "boss-phase";
    phase: number;
    name: string;
    modifiers: BossModifierId[];
} | {
    type: "enemy-healed";
    amount: number;
} | {
    type: "deck-shuffled";
} | {
    type: "combat-won";
} | {
    type: "combat-retreated";
} | {
    type: "combat-lost";
};
/** Player is deciding what to do with the current hand. */
type RoundPhase = "player" | "resolved";
interface CombatState {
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
interface StartCombatOptions {
    deck: readonly Card[];
    enemy: Enemy;
    seed: string;
    rounds?: number;
    mulligans?: number;
    armor?: number;
    relics?: readonly Relic[];
    stake?: number;
}
type RoomType = "combat" | "elite" | "shop" | "rest" | "event" | "boss";
interface Room {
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
type RunStatus = "active" | "won" | "lost";
type ShopItemKind = "card" | "relic" | "heal";
interface ShopItem {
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
interface Reward {
    id: string;
    card: Card;
}
type EventEffect = {
    type: "chips";
    amount: number;
} | {
    type: "heal";
    amount: number;
} | {
    type: "add-card";
    count: number;
} | {
    type: "remove-card";
    count: number;
} | {
    type: "relic";
} | {
    type: "armor";
    amount: number;
} | {
    type: "nothing";
};
interface EventOption {
    id: string;
    label: string;
    description: string;
    effects: EventEffect[];
    /** Minimum chips required to pick this option. */
    requiresChips?: number;
}
interface GameEvent {
    id: string;
    title: string;
    body: string;
    options: EventOption[];
}
interface EventOutcome {
    message: string;
    effects: string[];
}
interface CurrentEvent {
    eventId: string;
    resolved: boolean;
    outcome: EventOutcome | null;
}
type RunEvent = {
    type: "run-started";
    seed: string;
} | {
    type: "room-entered";
    roomId: string;
    roomName: string;
} | {
    type: "shop-entered";
    itemIds: string[];
} | {
    type: "item-bought";
    itemId: string;
    price: number;
} | {
    type: "reward-claimed";
    cardId: string;
} | {
    type: "reward-skipped";
} | {
    type: "rest-used";
    healed: number;
} | {
    type: "combat-won";
    enemyId: string;
    rewardChips: number;
} | {
    type: "combat-retreated";
    enemyId: string;
} | {
    type: "room-chosen";
    roomId: string;
} | {
    type: "event-resolved";
    eventId: string;
    optionId: string;
} | {
    type: "act-completed";
    act: number;
} | {
    type: "run-won";
} | {
    type: "run-lost";
};
interface RunState {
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
interface CreateRunOptions {
    seed: string;
    deck?: readonly Card[];
    relics?: readonly Relic[];
    rooms?: readonly Room[];
    endless?: boolean;
}
type RunAction = {
    type: "enter";
} | {
    type: "choose";
    roomId: string;
} | {
    type: "hit";
} | {
    type: "stand";
} | {
    type: "double";
} | {
    type: "mulligan";
} | {
    type: "deal";
} | {
    type: "retreat";
} | {
    type: "buy";
    itemId: string;
} | {
    type: "rest";
} | {
    type: "event";
    optionId: string;
} | {
    type: "claim";
    rewardId: string;
} | {
    type: "skip";
} | {
    type: "advance";
};
interface RunLog {
    version: 1;
    seed: string;
    engineVersion: string;
    actions: RunAction[];
}
interface RunScore {
    score: number;
    status: RunStatus;
    totalChipsEarned: number;
    deckSize: number;
    roomsCleared: number;
    relics: number;
    act: number;
}

/** The dealer hits while below this total and stands on it. */
declare const DEALER_STANDS_ON = 17;
declare const BLACKJACK_TARGET = 21;
interface HandValue {
    total: number;
    /** True when an ace is still counted as eleven. */
    soft: boolean;
}
/**
 * Total value of a blackjack hand.
 * Aces are promoted to eleven only when that does not bust the hand.
 */
declare function handValue(cards: readonly Card[]): HandValue;
declare function isBust(cards: readonly Card[]): boolean;
/** A natural blackjack is an ace and a ten-value card on the first two cards. */
declare function isNaturalBlackjack(cards: readonly Card[]): boolean;
declare function dealerShouldHit(cards: readonly Card[]): boolean;
/**
 * Random critical multiplier for a natural blackjack, between 1.5 and 3.0.
 * Deterministic for a given seed so replays stay verifiable.
 */
declare function rollCriticalMultiplier(seed: string): number;

/** Creates a fresh 52-card deck in a stable order. */
declare function createStandardDeck(): Card[];
/** Twenty-four cards, ranks 2 through 7 in every suit. The Deckbound starting deck. */
declare function createStarterDeck(): Card[];
/** Numeric value used for ordering: 2 through 14, with ace high. */
declare function rankValue(rank: Rank): number;
/** Points contributed by a single card, including modifiers. */
declare function cardValue(card: Card): number;

/** Folds the resolved table and deals the next round. */
declare function nextRound(state: CombatState): CombatState;
declare function startCombat(options: StartCombatOptions): CombatState;
declare function hit(state: CombatState): CombatState;
declare function stand(state: CombatState): CombatState;
declare function double(state: CombatState): CombatState;
declare function mulligan(state: CombatState): CombatState;
declare function retreatCombat(state: CombatState): CombatState;
/** Cards that survive the combat, in deterministic order. */
declare function getRemainingDeck(state: CombatState): Card[];
declare function isCombatOver(state: CombatState): boolean;

declare const BOSS_MODIFIERS: Record<BossModifierId, BossModifier>;
interface BossArchetype {
    id: string;
    name: string;
    maxHp: number;
    attack: number;
    weakSuit: Suit;
}
declare const BOSS_ARCHETYPES: readonly BossArchetype[];
/**
 * Generates a deterministic boss for the given act.
 * Act 1 is always The House; later acts mix archetypes, modifiers and phases.
 */
declare function createBoss(seed: string, act: number): Enemy;
declare function getBossModifier(id: BossModifierId): BossModifier;

declare const ENEMIES: Record<string, Enemy>;
/** Enemies available for each rank. Map generation draws from these pools. */
declare const ENEMY_POOLS: Record<EnemyRank, readonly string[]>;
declare function getEnemy(id: string): Enemy;
declare function enemiesForRank(rank: EnemyRank): Enemy[];

declare const RELIC_POOL: readonly Relic[];
declare function relicPrice(relic: Relic): number;

/**
 * Builds a random act map. The number of layers (7-10), the number of rooms
 * per layer (1-3) and the room types are derived from the seed. Every act
 * guarantees at least one shop, one rest and one event, and every path
 * eventually reaches the boss.
 */
declare function createActMap(seed: string, act?: number): Room[];
/** Linear act kept for tests and consumers that pass their own rooms. */
declare function createActOneRooms(seed?: string): Room[];

/**
 * Each event trades different resources: chips, deck cards (life), armor or relics.
 * No option should be strictly better than another one.
 */
declare const EVENTS: Record<string, GameEvent>;
declare const EVENT_IDS: string[];
declare function getEvent(id: string): GameEvent;
declare function chooseEventOption(run: RunState, optionId: string): RunState;
declare function getEventOptions(event: GameEvent): readonly EventOption[];

declare function scoreRun(run: RunState): RunScore;
/**
 * Replays a complete run log with the same deterministic engine.
 * The API uses this to validate submitted scores.
 */
declare function replayRun(log: RunLog): RunScore;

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

declare function createRun(options: CreateRunOptions): RunState;
declare function getCurrentRoom(run: RunState): Room;
declare function getNextRoomIds(run: RunState): string[];
declare function getNextRooms(run: RunState): Room[];
declare function startRoom(run: RunState, enemies?: Readonly<Record<string, Enemy>>): RunState;
declare function hitRun(run: RunState): RunState;
declare function standRun(run: RunState): RunState;
declare function doubleRun(run: RunState): RunState;
declare function mulliganRun(run: RunState): RunState;
declare function nextRoundRun(run: RunState): RunState;
declare function retreatRun(run: RunState): RunState;
declare function advanceRoom(run: RunState): RunState;
declare function chooseRoom(run: RunState, roomId: string): RunState;
interface RunSummary {
    status: RunState["status"];
    chips: number;
    totalChipsEarned: number;
    deckSize: number;
    relics: number;
    roomIndex: number;
    roomName: string;
    roomsCleared: number;
    act: number;
    armor: number;
}
declare function getRunSummary(run: RunState): RunSummary;

/** Extra chips per card of the boss weak suit held in the final hand. */
declare const WEAK_SUIT_BONUS = 2;
/**
 * Turns a finished blackjack hand into damage.
 * Chips come from the hand total, the weak suit and relics.
 * The multiplier is the bet times the table stake, boosted by a critical hit.
 */
declare function scoreBlackjackHand(cards: readonly Card[], options?: ScoreOptions): ScoreResult;

declare function generateShop(run: RunState): ShopItem[];
declare function generateRewards(run: RunState): Reward[];
declare function buyShopItem(run: RunState, itemId: string): RunState;
declare function claimReward(run: RunState, rewardId: string): RunState;
declare function skipReward(run: RunState): RunState;
declare function useRest(run: RunState): RunState;

declare const ENGINE_VERSION = "0.8.0";

export { BLACKJACK_TARGET, BOSS_ARCHETYPES, BOSS_MODIFIERS, DEALER_STANDS_ON, ENEMIES, ENEMY_POOLS, ENGINE_VERSION, EVENTS, EVENT_IDS, RANKS, RELIC_POOL, SUITS, SUIT_SYMBOLS, WEAK_SUIT_BONUS, advanceRoom, buyShopItem, cardValue, chooseEventOption, chooseRoom, claimReward, createActMap, createActOneRooms, createBoss, createRng, createRun, createStandardDeck, createStarterDeck, dealerShouldHit, double, doubleRun, enemiesForRank, generateRewards, generateShop, getBossModifier, getCurrentRoom, getEnemy, getEvent, getEventOptions, getNextRoomIds, getNextRooms, getRemainingDeck, getRunSummary, handValue, hashSeed, hit, hitRun, isBust, isCombatOver, isNaturalBlackjack, mulligan, mulliganRun, nextRound, nextRoundRun, rankValue, relicPrice, replayRun, retreatCombat, retreatRun, rollCriticalMultiplier, scoreBlackjackHand, scoreRun, skipReward, stand, standRun, startCombat, startRoom, useRest };
export type { BossModifier, BossModifierId, BossPhase, Card, CombatEvent, CombatState, CombatStatus, CreateRunOptions, CurrentEvent, Enemy, EnemyRank, EventEffect, EventOption, EventOutcome, GameEvent, HandValue, Rank, Relic, Reward, Rng, Room, RoomType, RoundOutcome, RoundPhase, RoundResult, RunAction, RunEvent, RunLog, RunScore, RunState, RunStatus, RunSummary, ScoreOptions, ScoreResult, ShopItem, ShopItemKind, StartCombatOptions, Suit };
