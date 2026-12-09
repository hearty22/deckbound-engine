import { evaluateHand } from "./poker.js";
import { createRng } from "./rng.js";
import { scoreHand } from "./scoring.js";
import type { BossModifierId, Card, CombatState, StartCombatOptions } from "./types.js";

export const HAND_SIZE = 5;
const MAX_ARMOR = 5;

function cloneCombat(state: CombatState): CombatState {
  return {
    ...state,
    deck: [...state.deck],
    drawPile: [...state.drawPile],
    hand: [...state.hand],
    discardPile: [...state.discardPile],
    relics: [...state.relics],
    modifiers: [...state.modifiers],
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

function addModifier(state: CombatState, id: BossModifierId): void {
  if (!state.modifiers.includes(id)) {
    state.modifiers.push(id);
  }
}

function phaseAttackBonus(state: CombatState): number {
  return (
    state.enemy.phases
      ?.slice(0, Math.max(0, state.phase - 1))
      .reduce((total, phase) => total + (phase.attackBonus ?? 0), 0) ?? 0
  );
}

function applyPhase(state: CombatState): void {
  const phases = state.enemy.phases;
  if (!phases || phases.length === 0) {
    return;
  }

  const ratio = state.enemyHp / state.enemy.maxHp;
  const target = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;

  while (state.phase < target) {
    const phase = phases[state.phase - 1];
    state.phase += 1;
    if (!phase) {
      continue;
    }
    for (const modifier of phase.modifiers) {
      addModifier(state, modifier);
    }
    if (phase.weakSuit) {
      state.enemy = { ...state.enemy, weakSuit: phase.weakSuit };
    }
    if (state.modifiers.includes("armored")) {
      state.enemyArmor += Math.max(10, Math.round(state.enemy.maxHp * 0.08));
    }
    state.events.push({
      type: "boss-phase",
      phase: state.phase,
      name: phase.name,
      modifiers: [...phase.modifiers],
    });
  }
}

function enemyAttackCount(state: CombatState): number {
  let attack = state.enemy.attack + phaseAttackBonus(state);
  if (state.modifiers.includes("taxing")) {
    attack += 1;
  }
  if (state.modifiers.includes("enraged") && state.enemyHp < state.enemy.maxHp * 0.5) {
    attack += 1;
  }
  return attack;
}

export function startCombat(options: StartCombatOptions): CombatState {
  const { deck, enemy, seed, hands = 3, discards = 2, armor = 0, relics = [] } = options;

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

  const modifiers = [...(enemy.modifiers ?? [])];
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
    armor: Math.max(0, Math.min(MAX_ARMOR, armor)),
    enemyArmor: modifiers.includes("armored") ? Math.max(10, Math.round(enemy.maxHp * 0.05)) : 0,
    phase: 1,
    modifiers,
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

  const armorAbsorbed = Math.min(next.enemyArmor, score.damage);
  next.enemyArmor -= armorAbsorbed;
  next.enemyHp = Math.max(0, next.enemyHp - (score.damage - armorAbsorbed));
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

  applyPhase(next);

  const attack = enemyAttackCount(next);
  const armorLost = Math.min(next.armor, attack);
  next.armor -= armorLost;
  const lost = removeCardsFromDeck(next, attack - armorLost);
  next.events.push({
    type: "enemy-attacked",
    cardsLost: lost.map((card) => card.id),
    armorLost,
  });

  if (next.modifiers.includes("regenerating") && next.enemyHp > 0) {
    const healed = Math.max(1, Math.round(next.enemy.maxHp * 0.03));
    next.enemyHp = Math.min(next.enemy.maxHp, next.enemyHp + healed);
    next.events.push({ type: "enemy-healed", amount: healed });
  }

  if (next.modifiers.includes("shuffler") && next.drawPile.length > 1) {
    const rng = createRng(`${next.seed}:shuffle:${next.turn}:${next.events.length}`);
    next.drawPile = rng.shuffle(next.drawPile);
    next.events.push({ type: "deck-shuffled" });
  }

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
