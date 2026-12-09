import { evaluateHand } from "./poker.js";
import { createRng } from "./rng.js";
import { scoreHand } from "./scoring.js";
import type { Card, CombatState, StartCombatOptions } from "./types.js";

export const HAND_SIZE = 5;

function cloneCombat(state: CombatState): CombatState {
  return {
    ...state,
    deck: [...state.deck],
    drawPile: [...state.drawPile],
    hand: [...state.hand],
    discardPile: [...state.discardPile],
    relics: [...state.relics],
    events: [...state.events],
  };
}

function drawToHand(state: CombatState): void {
  while (state.hand.length < HAND_SIZE) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) {
        return;
      }
      const rng = createRng(`${state.seed}:reshuffle:${state.turn}:${state.events.length}`);
      state.drawPile = rng.shuffle(state.discardPile);
      state.discardPile = [];
    }
    const card = state.drawPile.pop();
    if (!card) {
      return;
    }
    state.hand.push(card);
  }
}

function removeCardsFromDeck(state: CombatState, count: number): Card[] {
  const lost: Card[] = [];
  for (let index = 0; index < count; index += 1) {
    const card = state.drawPile.pop() ?? state.hand.pop() ?? state.discardPile.pop();
    if (!card) {
      break;
    }
    lost.push(card);
    state.deck = state.deck.filter((item) => item.id !== card.id);
  }
  return lost;
}

function selectCards(state: CombatState, cardIds: readonly string[]): Card[] {
  if (cardIds.length < 1 || cardIds.length > HAND_SIZE) {
    throw new Error("Select between one and five cards");
  }
  if (new Set(cardIds).size !== cardIds.length) {
    throw new Error("Card ids must be unique");
  }

  const cards: Card[] = [];
  for (const id of cardIds) {
    const card = state.hand.find((item) => item.id === id);
    if (!card) {
      throw new Error(`Card ${id} is not in hand`);
    }
    cards.push(card);
  }
  return cards;
}

export function startCombat(options: StartCombatOptions): CombatState {
  const { deck, enemy, seed, hands = 3, discards = 2, relics = [] } = options;

  if (deck.length === 0) {
    throw new Error("Combat requires at least one card");
  }
  if (enemy.maxHp <= 0) {
    throw new Error("Enemy maxHp must be positive");
  }
  if (hands <= 0) {
    throw new Error("hands must be positive");
  }
  if (discards < 0) {
    throw new Error("discards cannot be negative");
  }

  const state: CombatState = {
    seed,
    enemy,
    enemyHp: enemy.maxHp,
    deck: [...deck],
    drawPile: createRng(`${seed}:shuffle`).shuffle(deck),
    hand: [],
    discardPile: [],
    relics: [...relics],
    handsLeft: hands,
    discardsLeft: discards,
    status: "active",
    turn: 1,
    events: [],
  };

  drawToHand(state);
  state.events.push({
    type: "combat-started",
    enemyId: enemy.id,
    hand: state.hand.map((card) => card.id),
  });

  return state;
}

export function playHand(state: CombatState, cardIds: readonly string[]): CombatState {
  if (state.status !== "active") {
    throw new Error(`Combat is already ${state.status}`);
  }
  if (state.handsLeft <= 0) {
    throw new Error("No hands left");
  }

  const next = cloneCombat(state);
  const cards = selectCards(next, cardIds);
  const hand = evaluateHand(cards);
  const score = scoreHand(hand, {
    weakSuit: next.enemy.weakSuit,
    relics: next.relics,
  });

  const played = new Set(cardIds);
  next.hand = next.hand.filter((card) => !played.has(card.id));
  next.discardPile.push(...cards);
  next.enemyHp = Math.max(0, next.enemyHp - score.damage);
  next.handsLeft -= 1;
  next.turn += 1;
  next.events.push({
    type: "hand-played",
    handRank: hand.rank,
    score,
    cardIds: [...cardIds],
  });

  if (next.enemyHp <= 0) {
    next.status = "won";
    next.events.push({ type: "combat-won" });
    return next;
  }

  const lost = removeCardsFromDeck(next, next.enemy.attack);
  next.events.push({
    type: "enemy-attacked",
    cardsLost: lost.map((card) => card.id),
  });

  if (next.deck.length === 0) {
    next.status = "lost";
    next.events.push({ type: "combat-lost" });
    return next;
  }

  if (next.handsLeft <= 0) {
    next.status = "retreated";
    next.events.push({ type: "combat-retreated" });
    return next;
  }

  drawToHand(next);
  return next;
}

export function discardCards(state: CombatState, cardIds: readonly string[]): CombatState {
  if (state.status !== "active") {
    throw new Error(`Combat is already ${state.status}`);
  }
  if (state.discardsLeft <= 0) {
    throw new Error("No discards left");
  }

  const next = cloneCombat(state);
  const cards = selectCards(next, cardIds);
  const selected = new Set(cardIds);

  next.hand = next.hand.filter((card) => !selected.has(card.id));
  next.discardPile.push(...cards);
  next.discardsLeft -= 1;
  next.events.push({ type: "cards-discarded", cardIds: [...cardIds] });
  drawToHand(next);

  return next;
}

export function retreatCombat(state: CombatState): CombatState {
  if (state.status !== "active") {
    throw new Error(`Combat is already ${state.status}`);
  }

  const next = cloneCombat(state);
  next.status = "retreated";
  next.events.push({ type: "combat-retreated" });
  return next;
}

/** Cards that survive the combat, in deterministic order. */
export function getRemainingDeck(state: CombatState): Card[] {
  return [...state.drawPile, ...state.hand, ...state.discardPile];
}

export function isCombatOver(state: CombatState): boolean {
  return state.status !== "active";
}
