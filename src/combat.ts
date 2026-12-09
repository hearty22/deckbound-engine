import {
  BLACKJACK_TARGET,
  dealerShouldHit,
  handValue,
  isNaturalBlackjack,
  rollCriticalMultiplier,
} from "./blackjack.js";
import { createStandardDeck } from "./cards.js";
import { createRng } from "./rng.js";
import { scoreBlackjackHand } from "./scoring.js";
import type {
  BossModifierId,
  Card,
  CombatState,
  RoundOutcome,
  RoundResult,
  StartCombatOptions,
} from "./types.js";

const MAX_ARMOR = 5;
const DEFAULT_ROUNDS = 6;
const DEFAULT_MULLIGANS = 2;

function cloneCombat(state: CombatState): CombatState {
  return {
    ...state,
    deck: [...state.deck],
    drawPile: [...state.drawPile],
    hand: [...state.hand],
    dealerHand: [...state.dealerHand],
    dealerShoe: [...state.dealerShoe],
    discardPile: [...state.discardPile],
    dealerDiscard: [...state.dealerDiscard],
    relics: [...state.relics],
    modifiers: [...state.modifiers],
    events: [...state.events],
    lastRound: state.lastRound ? { ...state.lastRound } : null,
  };
}

function assertActive(state: CombatState): void {
  if (state.status !== "active") {
    throw new Error(`Combat is already ${state.status}`);
  }
}

function assertPlayerTurn(state: CombatState): void {
  assertActive(state);
  if (state.roundPhase !== "player") {
    throw new Error("The round is already resolved");
  }
}

function drawPlayerCard(state: CombatState): Card | undefined {
  if (state.drawPile.length === 0) {
    if (state.discardPile.length === 0) {
      return undefined;
    }
    const rng = createRng(`${state.seed}:reshuffle:${state.turn}:${state.events.length}`);
    state.drawPile = rng.shuffle(state.discardPile);
    state.discardPile = [];
  }
  return state.drawPile.pop();
}

function drawDealerCard(state: CombatState): Card | undefined {
  if (state.dealerShoe.length === 0) {
    const rng = createRng(`${state.seed}:dealer:${state.turn}:${state.events.length}`);
    state.dealerShoe = rng.shuffle(createStandardDeck());
    state.dealerDiscard = [];
  }
  return state.dealerShoe.pop();
}

function foldTable(state: CombatState): void {
  state.discardPile.push(...state.hand);
  state.dealerDiscard.push(...state.dealerHand);
  if (state.dealerHole) {
    state.dealerDiscard.push(state.dealerHole);
  }
  state.hand = [];
  state.dealerHand = [];
  state.dealerHole = null;
}

function dealRound(state: CombatState): void {
  state.bet = 1;
  state.roundPhase = "player";

  for (let index = 0; index < 2; index += 1) {
    const card = drawPlayerCard(state);
    if (!card) {
      break;
    }
    state.hand.push(card);
  }

  const upcard = drawDealerCard(state);
  if (upcard) {
    state.dealerHand.push(upcard);
  }
  state.dealerHole = drawDealerCard(state) ?? null;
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

function removeCardsFromDeck(state: CombatState, count: number): Card[] {
  const lost: Card[] = [];
  for (let index = 0; index < count; index += 1) {
    const card = state.drawPile.pop() ?? state.discardPile.pop() ?? state.hand.pop();
    if (!card) {
      break;
    }
    lost.push(card);
    state.deck = state.deck.filter((item) => item.id !== card.id);
  }
  return lost;
}

function applyEnemyAttack(state: CombatState): void {
  const attack = enemyAttackCount(state);
  const armorLost = Math.min(state.armor, attack);
  state.armor -= armorLost;
  const lost = removeCardsFromDeck(state, attack - armorLost);
  state.events.push({
    type: "enemy-attacked",
    cardsLost: lost.map((card) => card.id),
    armorLost,
  });
}

function endCombat(state: CombatState, status: "lost" | "retreated"): void {
  state.status = status;
  state.events.push({ type: status === "lost" ? "combat-lost" : "combat-retreated" });
}

function resolveRound(state: CombatState, playerBusted = false): void {
  const player = handValue(state.hand);

  if (state.dealerHole) {
    state.dealerHand.push(state.dealerHole);
    const revealed = state.dealerHole;
    state.dealerHole = null;
    state.events.push({
      type: "dealer-revealed",
      cardId: revealed.id,
      total: handValue(state.dealerHand).total,
    });
  }

  if (!playerBusted) {
    while (dealerShouldHit(state.dealerHand)) {
      const card = drawDealerCard(state);
      if (!card) {
        break;
      }
      state.dealerHand.push(card);
      state.events.push({
        type: "dealer-hit",
        cardId: card.id,
        total: handValue(state.dealerHand).total,
      });
    }
  }

  const dealer = handValue(state.dealerHand);
  if (dealer.total > BLACKJACK_TARGET) {
    state.events.push({ type: "dealer-busted", total: dealer.total });
  }

  let outcome: RoundOutcome;
  if (player.total > BLACKJACK_TARGET) {
    outcome = "lost";
  } else if (dealer.total > BLACKJACK_TARGET || player.total > dealer.total) {
    outcome = "won";
  } else if (player.total === dealer.total) {
    outcome = "pushed";
  } else {
    outcome = "lost";
  }

  const natural = !playerBusted && isNaturalBlackjack(state.hand);
  const critMultiplier = natural ? rollCriticalMultiplier(`${state.seed}:crit:${state.turn}`) : 1;

  state.roundsLeft = Math.max(0, state.roundsLeft - 1);
  state.roundPhase = "resolved";

  const result: RoundResult = {
    outcome,
    playerTotal: player.total,
    dealerTotal: dealer.total,
  };

  if (outcome === "won") {
    const score = scoreBlackjackHand(state.hand, {
      weakSuit: state.enemy.weakSuit,
      relics: state.relics,
      bet: state.bet,
      stake: state.stake,
      critMultiplier,
    });
    const absorbed = Math.min(state.enemyArmor, score.damage);
    state.enemyArmor -= absorbed;
    state.enemyHp = Math.max(0, state.enemyHp - (score.damage - absorbed));
    result.score = score;
    state.events.push({
      type: "round-won",
      score,
      playerTotal: player.total,
      dealerTotal: dealer.total,
      critical: critMultiplier > 1,
    });
    applyPhase(state);
    if (state.enemyHp <= 0) {
      state.status = "won";
      state.events.push({ type: "combat-won" });
      state.lastRound = result;
      return;
    }
  } else if (outcome === "pushed") {
    state.events.push({
      type: "round-pushed",
      playerTotal: player.total,
      dealerTotal: dealer.total,
    });
  } else {
    state.events.push({
      type: "round-lost",
      playerTotal: player.total,
      dealerTotal: dealer.total,
    });
    if (state.modifiers.includes("regenerating") && state.enemyHp > 0) {
      const healed = Math.max(1, Math.round(state.enemy.maxHp * 0.03));
      state.enemyHp = Math.min(state.enemy.maxHp, state.enemyHp + healed);
      state.events.push({ type: "enemy-healed", amount: healed });
    }
    applyEnemyAttack(state);
  }

  state.lastRound = result;

  if (state.deck.length === 0) {
    endCombat(state, "lost");
    return;
  }

  if (state.roundsLeft <= 0) {
    endCombat(state, "retreated");
    return;
  }

  if (state.modifiers.includes("shuffler") && state.drawPile.length > 1) {
    const rng = createRng(`${state.seed}:shuffle:${state.turn}:${state.events.length}`);
    state.drawPile = rng.shuffle(state.drawPile);
    state.events.push({ type: "deck-shuffled" });
  }

  // The table stays as it was resolved until the player asks for the next round.
  state.roundPhase = "resolved";
}

/** Folds the resolved table and deals the next round. */
export function nextRound(state: CombatState): CombatState {
  assertActive(state);
  if (state.roundPhase !== "resolved") {
    throw new Error("The round is still in progress");
  }

  const next = cloneCombat(state);
  next.turn += 1;
  foldTable(next);
  dealRound(next);
  return next;
}

export function startCombat(options: StartCombatOptions): CombatState {
  const {
    deck,
    enemy,
    seed,
    rounds = DEFAULT_ROUNDS,
    mulligans = DEFAULT_MULLIGANS,
    armor = 0,
    relics = [],
    stake = 3,
  } = options;

  if (deck.length === 0) {
    throw new Error("Combat requires at least one card");
  }
  if (enemy.maxHp <= 0) {
    throw new Error("Enemy maxHp must be positive");
  }
  if (rounds <= 0) {
    throw new Error("rounds must be positive");
  }
  if (mulligans < 0) {
    throw new Error("mulligans cannot be negative");
  }

  const modifiers = [...(enemy.modifiers ?? [])];
  const state: CombatState = {
    seed,
    enemy,
    enemyHp: enemy.maxHp,
    deck: [...deck],
    drawPile: createRng(`${seed}:shuffle`).shuffle(deck),
    hand: [],
    dealerHand: [],
    dealerHole: null,
    dealerShoe: createRng(`${seed}:dealer`).shuffle(createStandardDeck()),
    discardPile: [],
    dealerDiscard: [],
    relics: [...relics],
    roundsLeft: rounds,
    mulligansLeft: mulligans,
    bet: 1,
    stake: Math.max(1, stake),
    armor: Math.max(0, Math.min(MAX_ARMOR, armor)),
    enemyArmor: modifiers.includes("armored") ? Math.max(10, Math.round(enemy.maxHp * 0.05)) : 0,
    phase: 1,
    modifiers,
    status: "active",
    turn: 1,
    roundPhase: "player",
    lastRound: null,
    events: [],
  };

  dealRound(state);
  state.events.push({
    type: "combat-started",
    enemyId: enemy.id,
    hand: state.hand.map((card) => card.id),
    dealerUpcard: state.dealerHand[0]?.id ?? "",
  });

  return state;
}

export function hit(state: CombatState): CombatState {
  assertPlayerTurn(state);
  if (handValue(state.hand).total > BLACKJACK_TARGET) {
    throw new Error("The hand is already busted");
  }

  const next = cloneCombat(state);
  const card = drawPlayerCard(next);
  if (!card) {
    throw new Error("The shoe is empty");
  }
  next.hand.push(card);
  const value = handValue(next.hand);
  next.events.push({
    type: "card-hit",
    cardId: card.id,
    total: value.total,
    soft: value.soft,
  });

  if (value.total > BLACKJACK_TARGET) {
    next.events.push({ type: "player-busted", total: value.total });
    resolveRound(next, true);
  }

  return next;
}

export function stand(state: CombatState): CombatState {
  assertPlayerTurn(state);
  const next = cloneCombat(state);
  next.events.push({ type: "player-stood", total: handValue(next.hand).total });
  resolveRound(next);
  return next;
}

export function double(state: CombatState): CombatState {
  assertPlayerTurn(state);
  if (state.hand.length !== 2) {
    throw new Error("Double is only allowed on the first two cards");
  }

  const next = cloneCombat(state);
  next.bet = Math.min(2, next.bet * 2);
  const card = drawPlayerCard(next);
  if (!card) {
    throw new Error("The shoe is empty");
  }
  next.hand.push(card);
  const value = handValue(next.hand);
  next.events.push({ type: "player-doubled", cardId: card.id, total: value.total });
  if (value.total > BLACKJACK_TARGET) {
    next.events.push({ type: "player-busted", total: value.total });
  }
  resolveRound(next, value.total > BLACKJACK_TARGET);
  return next;
}

export function mulligan(state: CombatState): CombatState {
  assertPlayerTurn(state);
  if (state.mulligansLeft <= 0) {
    throw new Error("No mulligans left");
  }
  if (state.hand.length !== 2) {
    throw new Error("Mulligan is only allowed on the first two cards");
  }

  const next = cloneCombat(state);
  next.mulligansLeft -= 1;
  const removed = next.hand.map((card) => card.id);
  next.discardPile.push(...next.hand);
  next.hand = [];

  for (let index = 0; index < 2; index += 1) {
    const card = drawPlayerCard(next);
    if (!card) {
      break;
    }
    next.hand.push(card);
  }

  next.events.push({ type: "cards-mulliganed", cardIds: removed });
  return next;
}

export function retreatCombat(state: CombatState): CombatState {
  assertActive(state);
  const next = cloneCombat(state);
  endCombat(next, "retreated");
  return next;
}

/** Cards that survive the combat, in deterministic order. */
export function getRemainingDeck(state: CombatState): Card[] {
  return [...state.drawPile, ...state.hand, ...state.discardPile];
}

export function isCombatOver(state: CombatState): boolean {
  return state.status !== "active";
}
