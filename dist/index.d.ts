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
type CombatStatus = "active" | "won" | "retreated" | "lost";
type CombatEvent = {
    type: "combat-started";
    enemyId: string;
    hand: string[];
} | {
    type: "hand-played";
    handRank: HandRank;
    score: ScoreResult;
    cardIds: string[];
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
    type: "cards-discarded";
    cardIds: string[];
} | {
    type: "combat-won";
} | {
    type: "combat-retreated";
} | {
    type: "combat-lost";
};
interface CombatState {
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
interface StartCombatOptions {
    deck: readonly Card[];
    enemy: Enemy;
    seed: string;
    hands?: number;
    discards?: number;
    armor?: number;
    relics?: readonly Relic[];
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
    type: "play";
    cardIds: string[];
} | {
    type: "discard";
    cardIds: string[];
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

/** Creates a fresh 52-card deck in a stable order. */
declare function createStandardDeck(): Card[];
/** Twenty-four cards, ranks 2 through 7 in every suit. The Deckbound starting deck. */
declare function createStarterDeck(): Card[];
/** Numeric value used for straights: 2 through 14, with ace high by default. */
declare function rankValue(rank: Rank): number;
/** Chips contributed by a single card, including modifiers. */
declare function cardChips(card: Card): number;

declare const HAND_SIZE = 5;
declare function startCombat(options: StartCombatOptions): CombatState;
declare function playHand(state: CombatState, cardIds: readonly string[]): CombatState;
declare function discardCards(state: CombatState, cardIds: readonly string[]): CombatState;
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
 * Builds the act map. The layout is a 9-row graph: Lobby, seven rows of
 * two or three rooms, and The House. Every row reaches the next one, so
 * there are always several paths from start to boss.
 */
declare function createActMap(seed: string, act?: number): Room[];
/** Linear act kept for tests and consumers that pass their own rooms. */
declare function createActOneRooms(seed?: string): Room[];

declare const EVENTS: Record<string, GameEvent>;
declare const EVENT_IDS: string[];
declare function getEvent(id: string): GameEvent;
declare function chooseEventOption(run: RunState, optionId: string): RunState;
declare function getEventOptions(event: GameEvent): readonly EventOption[];

/** Relative strength of a hand rank. Higher is better. */
declare function handRankValue(rank: HandRank): number;
/**
 * Evaluates one to five cards and returns the best poker hand.
 * Straights, flushes, full houses and straight flushes require five cards.
 * Scoring cards are the cards that contribute chips.
 */
declare function evaluateHand(cards: readonly Card[]): HandResult;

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
declare function playRunHand(run: RunState, cardIds: readonly string[]): RunState;
declare function discardRunCards(run: RunState, cardIds: readonly string[]): RunState;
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

/**
 * Computes chips, multiplier and damage for a played hand.
 * A weak-suit card adds one point of multiplier per scoring card.
 */
declare function scoreHand(hand: HandResult, options?: ScoreOptions): ScoreResult;

declare function generateShop(run: RunState): ShopItem[];
declare function generateRewards(run: RunState): Reward[];
declare function buyShopItem(run: RunState, itemId: string): RunState;
declare function claimReward(run: RunState, rewardId: string): RunState;
declare function skipReward(run: RunState): RunState;
declare function useRest(run: RunState): RunState;

declare const ENGINE_VERSION = "0.6.0";

export { BOSS_ARCHETYPES, BOSS_MODIFIERS, ENEMIES, ENEMY_POOLS, ENGINE_VERSION, EVENTS, EVENT_IDS, HAND_RANK_ORDER, HAND_SIZE, RANKS, RELIC_POOL, SUITS, SUIT_SYMBOLS, advanceRoom, buyShopItem, cardChips, chooseEventOption, chooseRoom, claimReward, createActMap, createActOneRooms, createBoss, createRng, createRun, createStandardDeck, createStarterDeck, discardCards, discardRunCards, enemiesForRank, evaluateHand, generateRewards, generateShop, getBossModifier, getCurrentRoom, getEnemy, getEvent, getEventOptions, getNextRoomIds, getNextRooms, getRemainingDeck, getRunSummary, handRankValue, hashSeed, isCombatOver, playHand, playRunHand, rankValue, relicPrice, replayRun, retreatCombat, retreatRun, scoreHand, scoreRun, skipReward, startCombat, startRoom, useRest };
export type { BossModifier, BossModifierId, BossPhase, Card, CombatEvent, CombatState, CombatStatus, CreateRunOptions, CurrentEvent, Enemy, EnemyRank, EventEffect, EventOption, EventOutcome, GameEvent, HandRank, HandResult, Rank, Relic, Reward, Rng, Room, RoomType, RunAction, RunEvent, RunLog, RunScore, RunState, RunStatus, RunSummary, ScoreOptions, ScoreResult, ShopItem, ShopItemKind, StartCombatOptions, Suit };
