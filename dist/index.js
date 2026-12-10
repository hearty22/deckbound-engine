// src/types.ts
var SUITS = ["hearts", "diamonds", "clubs", "spades"];
var RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
var SUIT_SYMBOLS = {
  hearts: "\u2665",
  diamonds: "\u2666",
  clubs: "\u2663",
  spades: "\u2660"
};

// src/cards.ts
var RANK_POINTS = {
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  "10": 10,
  J: 10,
  Q: 10,
  K: 10,
  A: 11
};
function createStandardDeck() {
  return SUITS.flatMap(
    (suit) => RANKS.map((rank) => ({
      id: `${suit}-${rank}`,
      suit,
      rank
    }))
  );
}
var STARTER_RANKS = ["2", "3", "4", "5", "6", "7"];
function createStarterDeck() {
  return SUITS.flatMap(
    (suit) => STARTER_RANKS.map((rank) => ({
      id: `${suit}-${rank}`,
      suit,
      rank
    }))
  );
}
function rankValue(rank) {
  return RANKS.indexOf(rank) + 2;
}
function cardValue(card) {
  return RANK_POINTS[card.rank] + (card.bonusChips ?? 0);
}

// src/rng.ts
function hashSeed(seed) {
  let h = 1779033703 ^ seed.length;
  for (let index = 0; index < seed.length; index += 1) {
    h = Math.imul(h ^ seed.charCodeAt(index), 3432918353);
    h = h << 13 | h >>> 19;
  }
  h = Math.imul(h ^ h >>> 16, 2246822507);
  h = Math.imul(h ^ h >>> 13, 3266489909);
  return (h ^ h >>> 16) >>> 0;
}
function createRng(seed) {
  let state = hashSeed(seed);
  function next() {
    state = state + 1831565813 | 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  }
  function int(maxExclusive) {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new Error("maxExclusive must be a positive integer");
    }
    return Math.floor(next() * maxExclusive);
  }
  function pick(items) {
    if (items.length === 0) {
      throw new Error("Cannot pick from an empty array");
    }
    return items[int(items.length)];
  }
  function shuffle(items) {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swapIndex = int(index + 1);
      const current = copy[index];
      copy[index] = copy[swapIndex];
      copy[swapIndex] = current;
    }
    return copy;
  }
  return { next, int, pick, shuffle };
}

// src/blackjack.ts
var DEALER_STANDS_ON = 17;
var BLACKJACK_TARGET = 21;
function rankPoints(rank) {
  return Math.min(10, rankValue(rank));
}
function handValue(cards) {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    if (card.rank === "A") {
      aces += 1;
      total += 1;
    } else {
      total += rankPoints(card.rank);
    }
  }
  let soft = false;
  if (aces > 0 && total + 10 <= BLACKJACK_TARGET) {
    total += 10;
    soft = true;
  }
  return { total, soft };
}
function isBust(cards) {
  return handValue(cards).total > BLACKJACK_TARGET;
}
function isNaturalBlackjack(cards) {
  return cards.length === 2 && handValue(cards).total === BLACKJACK_TARGET;
}
function dealerShouldHit(cards) {
  return handValue(cards).total < DEALER_STANDS_ON;
}
function rollCriticalMultiplier(seed) {
  const value = 1.5 + createRng(seed).next() * 1.5;
  return Math.round(value * 10) / 10;
}

// src/scoring.ts
var WEAK_SUIT_BONUS = 2;
function scoreBlackjackHand(cards, options = {}) {
  const hand = handValue(cards);
  const bet = Math.max(1, options.bet ?? 1);
  const stake = Math.max(1, options.stake ?? 3);
  const critMultiplier = Math.max(1, options.critMultiplier ?? 1);
  const relicChips = options.relics?.reduce((total, relic) => total + (relic.chips ?? 0), 0) ?? 0;
  const relicMult = options.relics?.reduce((total, relic) => total + (relic.mult ?? 0), 0) ?? 0;
  const weakCards = options.weakSuit ? cards.filter((card) => card.suit === options.weakSuit).length : 0;
  const chips = hand.total + weakCards * WEAK_SUIT_BONUS + relicChips;
  const mult = Math.round((bet + relicMult) * stake * critMultiplier * 10) / 10;
  const damage = Math.round(chips * mult);
  return {
    chips,
    mult,
    damage,
    weakCards,
    critical: critMultiplier > 1,
    critMultiplier
  };
}

// src/combat.ts
var MAX_ARMOR = 5;
var DEFAULT_ROUNDS = 6;
var DEFAULT_MULLIGANS = 2;
function cloneCombat(state) {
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
    lastRound: state.lastRound ? { ...state.lastRound } : null
  };
}
function assertActive(state) {
  if (state.status !== "active") {
    throw new Error(`Combat is already ${state.status}`);
  }
}
function assertPlayerTurn(state) {
  assertActive(state);
  if (state.roundPhase !== "player") {
    throw new Error("The round is already resolved");
  }
}
function drawPlayerCard(state) {
  if (state.drawPile.length === 0) {
    if (state.discardPile.length === 0) {
      return void 0;
    }
    const rng = createRng(`${state.seed}:reshuffle:${state.turn}:${state.events.length}`);
    state.drawPile = rng.shuffle(state.discardPile);
    state.discardPile = [];
  }
  return state.drawPile.pop();
}
function drawDealerCard(state) {
  if (state.dealerShoe.length === 0) {
    const rng = createRng(`${state.seed}:dealer:${state.turn}:${state.events.length}`);
    state.dealerShoe = rng.shuffle(createStandardDeck());
    state.dealerDiscard = [];
  }
  return state.dealerShoe.pop();
}
function foldTable(state) {
  state.discardPile.push(...state.hand);
  state.dealerDiscard.push(...state.dealerHand);
  if (state.dealerHole) {
    state.dealerDiscard.push(state.dealerHole);
  }
  state.hand = [];
  state.dealerHand = [];
  state.dealerHole = null;
}
function dealRound(state) {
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
function addModifier(state, id) {
  if (!state.modifiers.includes(id)) {
    state.modifiers.push(id);
  }
}
function phaseAttackBonus(state) {
  return state.enemy.phases?.slice(0, Math.max(0, state.phase - 1)).reduce((total, phase) => total + (phase.attackBonus ?? 0), 0) ?? 0;
}
function applyPhase(state) {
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
      modifiers: [...phase.modifiers]
    });
  }
}
function enemyAttackCount(state) {
  let attack = state.enemy.attack + phaseAttackBonus(state);
  if (state.modifiers.includes("taxing")) {
    attack += 1;
  }
  if (state.modifiers.includes("enraged") && state.enemyHp < state.enemy.maxHp * 0.5) {
    attack += 1;
  }
  return attack;
}
function removeCardsFromDeck(state, count) {
  const lost = [];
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
function applyEnemyAttack(state) {
  const attack = enemyAttackCount(state);
  const armorLost = Math.min(state.armor, attack);
  state.armor -= armorLost;
  const lost = removeCardsFromDeck(state, attack - armorLost);
  state.events.push({
    type: "enemy-attacked",
    cardsLost: lost.map((card) => card.id),
    armorLost
  });
}
function endCombat(state, status) {
  state.status = status;
  state.events.push({ type: status === "lost" ? "combat-lost" : "combat-retreated" });
}
function resolveRound(state, playerBusted = false) {
  const player = handValue(state.hand);
  if (state.dealerHole) {
    state.dealerHand.push(state.dealerHole);
    const revealed = state.dealerHole;
    state.dealerHole = null;
    state.events.push({
      type: "dealer-revealed",
      cardId: revealed.id,
      total: handValue(state.dealerHand).total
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
        total: handValue(state.dealerHand).total
      });
    }
  }
  const dealer = handValue(state.dealerHand);
  if (dealer.total > BLACKJACK_TARGET) {
    state.events.push({ type: "dealer-busted", total: dealer.total });
  }
  let outcome;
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
  const result = {
    outcome,
    playerTotal: player.total,
    dealerTotal: dealer.total
  };
  if (outcome === "won") {
    const score = scoreBlackjackHand(state.hand, {
      weakSuit: state.enemy.weakSuit,
      relics: state.relics,
      bet: state.bet,
      stake: state.stake,
      critMultiplier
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
      critical: critMultiplier > 1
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
      dealerTotal: dealer.total
    });
  } else {
    state.events.push({
      type: "round-lost",
      playerTotal: player.total,
      dealerTotal: dealer.total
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
  state.roundPhase = "resolved";
}
function nextRound(state) {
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
function startCombat(options) {
  const {
    deck,
    enemy,
    seed,
    rounds = DEFAULT_ROUNDS,
    mulligans = DEFAULT_MULLIGANS,
    armor = 0,
    relics = [],
    stake = 3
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
  const modifiers = [...enemy.modifiers ?? []];
  const state = {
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
    events: []
  };
  dealRound(state);
  state.events.push({
    type: "combat-started",
    enemyId: enemy.id,
    hand: state.hand.map((card) => card.id),
    dealerUpcard: state.dealerHand[0]?.id ?? ""
  });
  return state;
}
function hit(state) {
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
    soft: value.soft
  });
  if (value.total > BLACKJACK_TARGET) {
    next.events.push({ type: "player-busted", total: value.total });
    resolveRound(next, true);
  }
  return next;
}
function stand(state) {
  assertPlayerTurn(state);
  const next = cloneCombat(state);
  next.events.push({ type: "player-stood", total: handValue(next.hand).total });
  resolveRound(next);
  return next;
}
function double(state) {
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
function mulligan(state) {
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
function retreatCombat(state) {
  assertActive(state);
  const next = cloneCombat(state);
  endCombat(next, "retreated");
  return next;
}
function getRemainingDeck(state) {
  return [...state.drawPile, ...state.hand, ...state.discardPile];
}
function isCombatOver(state) {
  return state.status !== "active";
}

// src/content/bosses.ts
var BOSS_MODIFIERS = {
  armored: {
    id: "armored",
    name: "Armored",
    description: "Gana armadura al cambiar de fase."
  },
  enraged: {
    id: "enraged",
    name: "Enraged",
    description: "Ataca m\xE1s fuerte cuando est\xE1 bajo 50% de vida."
  },
  taxing: {
    id: "taxing",
    name: "Taxing",
    description: "Sus ataques descartan una carta extra."
  },
  regenerating: {
    id: "regenerating",
    name: "Regenerating",
    description: "Recupera vida despu\xE9s de atacar."
  },
  shuffler: {
    id: "shuffler",
    name: "Shuffler",
    description: "Mezcla la baraja al final de cada turno."
  },
  "suit-shift": {
    id: "suit-shift",
    name: "Suit Shift",
    description: "Cambia su debilidad al entrar en fase 3."
  },
  greedy: {
    id: "greedy",
    name: "Greedy",
    description: "Se queda con algunas fichas al terminar el combate."
  }
};
var BOSS_ARCHETYPES = [
  { id: "house", name: "The House", maxHp: 150, attack: 3, weakSuit: "spades" },
  { id: "auditor", name: "The Auditor", maxHp: 145, attack: 3, weakSuit: "diamonds" },
  { id: "dealer", name: "The Dealer", maxHp: 140, attack: 4, weakSuit: "hearts" },
  { id: "landlord", name: "The Landlord", maxHp: 160, attack: 2, weakSuit: "clubs" },
  { id: "collector", name: "The Collector", maxHp: 155, attack: 3, weakSuit: "spades" },
  { id: "consultant", name: "The Consultant", maxHp: 150, attack: 3, weakSuit: "diamonds" }
];
var TITLES = [
  "Overtime",
  "The Foreclosure",
  "Final Notice",
  "The Merge",
  "Liquidation",
  "The Audit",
  "Hostile Takeover",
  "The Last Hand"
];
var SUITS2 = ["hearts", "diamonds", "clubs", "spades"];
function pickModifiers(rng, count, used) {
  const pool = Object.keys(BOSS_MODIFIERS).filter((id) => !used.has(id));
  const picked = [];
  while (picked.length < count && pool.length > 0) {
    const index = rng.int(pool.length);
    const [id] = pool.splice(index, 1);
    if (id) {
      picked.push(id);
      used.add(id);
    }
  }
  return picked;
}
function createBoss(seed, act) {
  const rng = createRng(`${seed}:boss:${act}`);
  const archetype = act === 1 ? BOSS_ARCHETYPES[0] : BOSS_ARCHETYPES[rng.int(BOSS_ARCHETYPES.length)];
  const used = /* @__PURE__ */ new Set();
  const modifiers = pickModifiers(rng, 2, used);
  const phase2Modifiers = pickModifiers(rng, 1, used);
  const phase3Modifiers = pickModifiers(rng, 1, used);
  const shiftedSuit = SUITS2.filter((suit) => suit !== archetype.weakSuit)[rng.int(3)];
  const phases = [
    {
      threshold: 0.66,
      name: "Phase 2",
      modifiers: phase2Modifiers,
      attackBonus: 1
    },
    {
      threshold: 0.33,
      name: "Phase 3",
      modifiers: phase3Modifiers,
      attackBonus: 1,
      weakSuit: used.has("suit-shift") ? shiftedSuit : void 0
    }
  ];
  const title = act === 1 ? "The House" : `${archetype.name}: ${TITLES[rng.int(TITLES.length)]}`;
  const hpScale = 1 + 0.42 * (act - 1);
  const attackScale = Math.floor((act - 1) / 2);
  return {
    id: `boss-${act}-${archetype.id}`,
    name: title,
    maxHp: Math.round(archetype.maxHp * hpScale),
    attack: archetype.attack + attackScale,
    weakSuit: archetype.weakSuit,
    rewardChips: 40 + act * 15,
    rank: "boss",
    archetype: archetype.id,
    modifiers,
    phases
  };
}
function getBossModifier(id) {
  return BOSS_MODIFIERS[id];
}

// src/content/enemies.ts
var ENEMIES = {
  intern: {
    id: "intern",
    name: "The Intern",
    maxHp: 40,
    attack: 1,
    weakSuit: "hearts",
    rewardChips: 10,
    rank: "rank1"
  },
  legacy: {
    id: "legacy",
    name: "Legacy Monolith",
    maxHp: 55,
    attack: 2,
    weakSuit: "diamonds",
    rewardChips: 12,
    rank: "rank1"
  },
  "coffee-run": {
    id: "coffee-run",
    name: "Coffee Run",
    maxHp: 50,
    attack: 1,
    weakSuit: "clubs",
    rewardChips: 11,
    rank: "rank1"
  },
  spike: {
    id: "spike",
    name: "Traffic Spike",
    maxHp: 70,
    attack: 2,
    weakSuit: "clubs",
    rewardChips: 14,
    rank: "rank2"
  },
  "merge-conflict": {
    id: "merge-conflict",
    name: "Merge Conflict",
    maxHp: 80,
    attack: 2,
    weakSuit: "diamonds",
    rewardChips: 16,
    rank: "rank2"
  },
  blackout: {
    id: "blackout",
    name: "Blackout",
    maxHp: 90,
    attack: 3,
    weakSuit: "hearts",
    rewardChips: 20,
    rank: "rank2"
  },
  auditor: {
    id: "auditor",
    name: "The Auditor",
    maxHp: 95,
    attack: 2,
    weakSuit: "spades",
    rewardChips: 18,
    rank: "elite"
  },
  overtime: {
    id: "overtime",
    name: "Overtime",
    maxHp: 100,
    attack: 3,
    weakSuit: "clubs",
    rewardChips: 22,
    rank: "rank3"
  },
  consultant: {
    id: "consultant",
    name: "The Consultant",
    maxHp: 110,
    attack: 3,
    weakSuit: "spades",
    rewardChips: 24,
    rank: "rank3"
  },
  "the-house": {
    id: "the-house",
    name: "The House",
    maxHp: 150,
    attack: 3,
    weakSuit: "spades",
    rewardChips: 50,
    rank: "boss"
  }
};
var ENEMY_POOLS = {
  rank1: ["intern", "legacy", "coffee-run"],
  rank2: ["spike", "merge-conflict", "blackout"],
  rank3: ["auditor", "overtime", "consultant"],
  // The Auditor is the only true elite, but Blackout and The Consultant
  // can appear as elites so the pool is never empty.
  elite: ["auditor", "blackout", "consultant"],
  boss: ["the-house"]
};
function getEnemy(id) {
  const enemy = ENEMIES[id];
  if (!enemy) {
    throw new Error(`Unknown enemy: ${id}`);
  }
  return enemy;
}
function enemiesForRank(rank) {
  return ENEMY_POOLS[rank].map(getEnemy);
}

// src/content/relics.ts
var RELIC_POOL = [
  { id: "lucky-coin", name: "Lucky Coin", chips: 10 },
  { id: "red-thread", name: "Red Thread", mult: 1 },
  { id: "loaded-die", name: "Loaded Die", chips: 5, mult: 1 },
  { id: "insurance", name: "Insurance Policy", chips: 20 },
  { id: "marked-deck", name: "Marked Deck", mult: 2 },
  { id: "house-cut", name: "House Cut", chips: 15 }
];
function relicPrice(relic) {
  return 10 + (relic.chips ?? 0) + (relic.mult ?? 0) * 8;
}

// src/run-utils.ts
function cloneRun(run) {
  return {
    ...run,
    deck: [...run.deck],
    relics: [...run.relics],
    rooms: run.rooms.map((room) => ({ ...room, next: room.next ? [...room.next] : void 0 })),
    visitedRoomIds: [...run.visitedRoomIds],
    clearedRoomIds: [...run.clearedRoomIds],
    events: [...run.events],
    currentEvent: run.currentEvent ? {
      ...run.currentEvent,
      outcome: run.currentEvent.outcome ? { ...run.currentEvent.outcome, effects: [...run.currentEvent.outcome.effects] } : null
    } : null,
    shop: run.shop ? run.shop.map((item) => ({ ...item })) : null,
    pendingReward: run.pendingReward ? run.pendingReward.map((reward) => ({ ...reward })) : null
  };
}
function markCleared(run, roomId) {
  if (!run.clearedRoomIds.includes(roomId)) {
    run.clearedRoomIds.push(roomId);
  }
}
function advanceAfterRoom(run) {
  const room = run.rooms[run.roomIndex];
  if (!room) {
    throw new Error("The run has no current room");
  }
  const next = cloneRun(run);
  markCleared(next, room.id);
  next.roomEntered = false;
  next.currentCombat = null;
  next.currentEvent = null;
  next.shop = null;
  next.pendingReward = null;
  next.restUsed = false;
  next.pendingChoice = false;
  const exits = room.next ?? [];
  if (exits.length === 0) {
    next.status = "won";
    next.events.push({ type: "run-won" });
    return next;
  }
  if (exits.length === 1) {
    const targetIndex = next.rooms.findIndex((candidate) => candidate.id === exits[0]);
    if (targetIndex < 0) {
      throw new Error(`Unknown room: ${exits[0]}`);
    }
    next.roomIndex = targetIndex;
    return next;
  }
  next.pendingChoice = true;
  return next;
}

// src/events.ts
var EVENTS = {
  "recruiter-offer": {
    id: "recruiter-offer",
    title: "La oferta del reclutador",
    body: "Un reclutador con demasiado entusiasmo te ofrece un contrato temporal. El sueldo es bueno, las condiciones no tanto.",
    options: [
      {
        id: "accept",
        label: "Aceptar el contrato",
        description: "Gan\xE1s 25 fichas y una carta nueva.",
        effects: [
          { type: "chips", amount: 25 },
          { type: "add-card", count: 1 }
        ]
      },
      {
        id: "negotiate",
        label: "Negociar",
        description: "Te qued\xE1s con una reliquia, sin fichas.",
        effects: [{ type: "relic" }]
      },
      {
        id: "decline",
        label: "Rechazar",
        description: "Gan\xE1s 1 de armadura y segu\xEDs con tu mazo intacto.",
        effects: [{ type: "armor", amount: 1 }]
      }
    ]
  },
  "office-coffee": {
    id: "office-coffee",
    title: "Caf\xE9 de la oficina",
    body: "La m\xE1quina de caf\xE9 todav\xEDa funciona. Hay una jarra entera y nadie mirando.",
    options: [
      {
        id: "drink",
        label: "Servirte un poco",
        description: "Cur\xE1s 3 cartas.",
        effects: [{ type: "heal", amount: 3 }]
      },
      {
        id: "sell",
        label: "Vender la jarra",
        description: "Gan\xE1s 15 fichas.",
        effects: [{ type: "chips", amount: 15 }]
      },
      {
        id: "share",
        label: "Compartirla",
        description: "Gan\xE1s 1 de armadura.",
        effects: [{ type: "armor", amount: 1 }]
      }
    ]
  },
  "the-audit": {
    id: "the-audit",
    title: "La auditor\xEDa",
    body: "Un auditor aparece con una planilla y muchas preguntas. Quiere revisar tu mazo.",
    options: [
      {
        id: "cooperate",
        label: "Cooperar",
        description: "Perd\xE9s una carta, pero te dejan una reliquia.",
        effects: [{ type: "remove-card", count: 1 }, { type: "relic" }]
      },
      {
        id: "bribe",
        label: "Coimear",
        description: "Pag\xE1s 20 fichas y sum\xE1s 2 cartas al mazo.",
        requiresChips: 20,
        effects: [
          { type: "chips", amount: -20 },
          { type: "add-card", count: 2 }
        ]
      },
      {
        id: "refuse",
        label: "Negarte",
        description: "Te multan con 10 fichas, pero gan\xE1s 1 de armadura.",
        effects: [
          { type: "chips", amount: -10 },
          { type: "armor", amount: 1 }
        ]
      }
    ]
  },
  "lost-drawer": {
    id: "lost-drawer",
    title: "El caj\xF3n olvidado",
    body: "Encontr\xE1s un caj\xF3n con cosas de alguien que se fue hace a\xF1os. Hay una reliquia, cartas y algo de efectivo.",
    options: [
      {
        id: "take-relic",
        label: "Quedarte la reliquia",
        description: "Gan\xE1s una reliquia.",
        effects: [{ type: "relic" }]
      },
      {
        id: "take-cards",
        label: "Quedarte las cartas",
        description: "Agreg\xE1s 2 cartas a tu mazo.",
        effects: [{ type: "add-card", count: 2 }]
      },
      {
        id: "take-chips",
        label: "Quedarte el efectivo",
        description: "Gan\xE1s 20 fichas.",
        effects: [{ type: "chips", amount: 20 }]
      }
    ]
  },
  overtime: {
    id: "overtime",
    title: "Horas extra",
    body: "El jefe necesita que te quedes hasta tarde. Otra vez. Promete compensarlo.",
    options: [
      {
        id: "stay",
        label: "Quedarte",
        description: "Gan\xE1s 35 fichas, pero perd\xE9s una carta.",
        effects: [
          { type: "chips", amount: 35 },
          { type: "remove-card", count: 1 }
        ]
      },
      {
        id: "negotiate",
        label: "Negociar horas",
        description: "Gan\xE1s 15 fichas y 1 de armadura.",
        effects: [
          { type: "chips", amount: 15 },
          { type: "armor", amount: 1 }
        ]
      },
      {
        id: "leave",
        label: "Irte",
        description: "Sum\xE1s una carta al mazo.",
        effects: [{ type: "add-card", count: 1 }]
      }
    ]
  },
  "vending-machine": {
    id: "vending-machine",
    title: "La m\xE1quina expendedora",
    body: "La m\xE1quina tiene una carta pegada detr\xE1s del vidrio. Tambi\xE9n tiene un cartel que dice que no devuelve el cambio.",
    options: [
      {
        id: "buy",
        label: "Pagar 10 fichas",
        description: "Gan\xE1s una carta nueva.",
        requiresChips: 10,
        effects: [
          { type: "chips", amount: -10 },
          { type: "add-card", count: 1 }
        ]
      },
      {
        id: "shake",
        label: "Sacudirla",
        description: "Gan\xE1s 12 fichas, pero perd\xE9s una carta.",
        effects: [
          { type: "chips", amount: 12 },
          { type: "remove-card", count: 1 }
        ]
      },
      {
        id: "walk",
        label: "Seguir caminando",
        description: "Gan\xE1s 1 de armadura.",
        effects: [{ type: "armor", amount: 1 }]
      }
    ]
  },
  "server-closet": {
    id: "server-closet",
    title: "El armario del servidor",
    body: "Un armario lleno de cables y una caja de cartas de repuesto. Tambi\xE9n hay una nota que dice 'no tocar'.",
    options: [
      {
        id: "restock",
        label: "Reponer cartas",
        description: "Cur\xE1s 2 cartas y gan\xE1s 1 de armadura.",
        effects: [
          { type: "heal", amount: 2 },
          { type: "armor", amount: 1 }
        ]
      },
      {
        id: "scrap",
        label: "Vender repuestos",
        description: "Gan\xE1s 20 fichas.",
        effects: [{ type: "chips", amount: 20 }]
      },
      {
        id: "rebuild",
        label: "Reconstruir algo",
        description: "Perd\xE9s una carta, pero gan\xE1s una reliquia.",
        effects: [{ type: "remove-card", count: 1 }, { type: "relic" }]
      }
    ]
  },
  "exit-interview": {
    id: "exit-interview",
    title: "Entrevista de salida",
    body: "Alguien de recursos humanos quiere saber qu\xE9 opin\xE1s de la empresa. Toma notas con mucho cuidado.",
    options: [
      {
        id: "honest",
        label: "Ser honesto",
        description: "Gan\xE1s una carta y 5 fichas.",
        effects: [
          { type: "add-card", count: 1 },
          { type: "chips", amount: 5 }
        ]
      },
      {
        id: "diplomatic",
        label: "Ser diplom\xE1tico",
        description: "Gan\xE1s 25 fichas.",
        effects: [{ type: "chips", amount: 25 }]
      },
      {
        id: "exaggerate",
        label: "Exagerar el curr\xEDculum",
        description: "Gan\xE1s una reliquia, pero perd\xE9s una carta.",
        effects: [{ type: "relic" }, { type: "remove-card", count: 1 }]
      }
    ]
  },
  "card-counter": {
    id: "card-counter",
    title: "El contador",
    body: "Un tipo con visera te ofrece su sistema para contar cartas. No es del todo legal, pero funciona.",
    options: [
      {
        id: "pay",
        label: "Pagarle 15 fichas",
        description: "Te deja una reliquia.",
        requiresChips: 15,
        effects: [{ type: "chips", amount: -15 }, { type: "relic" }]
      },
      {
        id: "learn",
        label: "Aprender gratis",
        description: "Gan\xE1s 1 carta, pero perd\xE9s 1 de armadura.",
        effects: [
          { type: "add-card", count: 1 },
          { type: "armor", amount: -1 }
        ]
      },
      {
        id: "leave",
        label: "No meterte",
        description: "Gan\xE1s 10 fichas de la apuesta que no jugaste.",
        effects: [{ type: "chips", amount: 10 }]
      }
    ]
  },
  "dealer-insurance": {
    id: "dealer-insurance",
    title: "Seguro del dealer",
    body: "El dealer te ofrece un seguro contra la pr\xF3xima mala mano. La letra chica es min\xFAscula.",
    options: [
      {
        id: "buy",
        label: "Comprar el seguro",
        description: "Pag\xE1s 15 fichas y gan\xE1s 2 de armadura.",
        requiresChips: 15,
        effects: [
          { type: "chips", amount: -15 },
          { type: "armor", amount: 2 }
        ]
      },
      {
        id: "decline",
        label: "Rechazar",
        description: "Sum\xE1s una carta al mazo.",
        effects: [{ type: "add-card", count: 1 }]
      },
      {
        id: "report",
        label: "Reportarlo",
        description: "Gan\xE1s 15 fichas, pero perd\xE9s 1 de armadura.",
        effects: [
          { type: "chips", amount: 15 },
          { type: "armor", amount: -1 }
        ]
      }
    ]
  },
  "shoe-swap": {
    id: "shoe-swap",
    title: "Cambio de baraja",
    body: "El dealer te deja cambiar cartas antes de la pr\xF3xima mano. Nada es gratis en esta mesa.",
    options: [
      {
        id: "trade",
        label: "Cambiar dos por una",
        description: "Pag\xE1s 10 fichas, sum\xE1s 2 cartas y perd\xE9s 1.",
        requiresChips: 10,
        effects: [
          { type: "chips", amount: -10 },
          { type: "add-card", count: 2 },
          { type: "remove-card", count: 1 }
        ]
      },
      {
        id: "sell",
        label: "Vender una carta",
        description: "Gan\xE1s 15 fichas, pero perd\xE9s una carta.",
        effects: [
          { type: "chips", amount: 15 },
          { type: "remove-card", count: 1 }
        ]
      },
      {
        id: "keep",
        label: "Quedarte como est\xE1s",
        description: "Gan\xE1s 1 de armadura.",
        effects: [{ type: "armor", amount: 1 }]
      }
    ]
  },
  "loan-shark": {
    id: "loan-shark",
    title: "El prestamista",
    body: "Un prestamista con anillo de oro te ofrece fichas por adelantado. No pregunta para qu\xE9.",
    options: [
      {
        id: "borrow",
        label: "Pedir 40 fichas",
        description: "Gan\xE1s 40 fichas, pero perd\xE9s 2 cartas del mazo.",
        effects: [
          { type: "chips", amount: 40 },
          { type: "remove-card", count: 2 }
        ]
      },
      {
        id: "work",
        label: "Trabajar para \xE9l",
        description: "Gan\xE1s 15 fichas y 1 de armadura.",
        effects: [
          { type: "chips", amount: 15 },
          { type: "armor", amount: 1 }
        ]
      },
      {
        id: "refuse",
        label: "Negarte",
        description: "Sum\xE1s una carta al mazo.",
        effects: [{ type: "add-card", count: 1 }]
      }
    ]
  },
  "tip-jar": {
    id: "tip-jar",
    title: "La propina",
    body: "El dealer deja un frasco sobre la mesa. Dice que la propina mejora la suerte, aunque no lo garantiza.",
    options: [
      {
        id: "tip",
        label: "Dejar 10 fichas",
        description: "Pag\xE1s 10 fichas y gan\xE1s una reliquia.",
        requiresChips: 10,
        effects: [{ type: "chips", amount: -10 }, { type: "relic" }]
      },
      {
        id: "skip",
        label: "No dejar nada",
        description: "Gan\xE1s 10 fichas.",
        effects: [{ type: "chips", amount: 10 }]
      },
      {
        id: "share",
        label: "Dejar 5 fichas",
        description: "Pag\xE1s 5 fichas y cur\xE1s 2 cartas.",
        requiresChips: 5,
        effects: [
          { type: "chips", amount: -5 },
          { type: "heal", amount: 2 }
        ]
      }
    ]
  },
  snitch: {
    id: "snitch",
    title: "El sopl\xF3n",
    body: "Alguien del casino quiere contarte un secreto sobre el dealer. A cambio de algo, claro.",
    options: [
      {
        id: "listen",
        label: "Escucharlo",
        description: "Pag\xE1s 5 fichas y sum\xE1s una carta.",
        requiresChips: 5,
        effects: [
          { type: "chips", amount: -5 },
          { type: "add-card", count: 1 }
        ]
      },
      {
        id: "pay",
        label: "Pagar por el secreto",
        description: "Pag\xE1s 15 fichas y gan\xE1s una reliquia.",
        requiresChips: 15,
        effects: [{ type: "chips", amount: -15 }, { type: "relic" }]
      },
      {
        id: "ignore",
        label: "Ignorarlo",
        description: "Gan\xE1s 1 de armadura.",
        effects: [{ type: "armor", amount: 1 }]
      }
    ]
  }
};
var EVENT_IDS = Object.keys(EVENTS);
function getEvent(id) {
  const event = EVENTS[id];
  if (!event) {
    throw new Error(`Unknown event: ${id}`);
  }
  return event;
}
function randomCard(run, source) {
  const rng = createRng(`${run.seed}:event:${source}`);
  const base = createStandardDeck()[rng.int(52)];
  const bonusChips = rng.int(4);
  return {
    ...base,
    id: `${base.id}-${source}`,
    ...bonusChips > 0 ? { bonusChips } : {}
  };
}
function addCards(run, count, source) {
  return Array.from(
    { length: count },
    (_, index) => randomCard(run, `${run.rooms[run.roomIndex]?.id ?? run.roomIndex}-${source}-${index}`)
  );
}
function removeCards(run, count, source) {
  if (run.deck.length <= 1) {
    return [];
  }
  const rng = createRng(
    `${run.seed}:event:${run.rooms[run.roomIndex]?.id ?? run.roomIndex}:${source}:remove`
  );
  const pool = [...run.deck];
  const removed = [];
  const max = Math.min(count, run.deck.length - 1);
  for (let index = 0; index < max; index += 1) {
    const pick = rng.int(pool.length);
    const [card] = pool.splice(pick, 1);
    if (card) {
      removed.push(card);
    }
  }
  run.deck = run.deck.filter((card) => !removed.some((item) => item.id === card.id));
  return removed;
}
function addRelic(run) {
  const available = RELIC_POOL.filter(
    (relic2) => !run.relics.some((owned) => owned.id === relic2.id)
  );
  if (available.length === 0) {
    return null;
  }
  const rng = createRng(`${run.seed}:event:${run.rooms[run.roomIndex]?.id ?? run.roomIndex}:relic`);
  const relic = available[rng.int(available.length)];
  run.relics.push(relic);
  return relic.name;
}
function applyEffect(run, effect) {
  switch (effect.type) {
    case "chips": {
      const before = run.chips;
      run.chips = Math.max(0, run.chips + effect.amount);
      if (effect.amount >= 0) {
        return `+${run.chips - before} fichas`;
      }
      return `-${before - run.chips} fichas`;
    }
    case "heal": {
      const cards = addCards(run, effect.amount, "heal");
      run.deck.push(...cards);
      return `+${cards.length} cartas al mazo`;
    }
    case "add-card": {
      const cards = addCards(run, effect.count, "add");
      run.deck.push(...cards);
      return `+${cards.length} carta${cards.length === 1 ? "" : "s"}`;
    }
    case "remove-card": {
      const removed = removeCards(run, effect.count, "remove");
      if (removed.length === 0) {
        return "no se removi\xF3 ninguna carta";
      }
      return `-${removed.length} carta${removed.length === 1 ? "" : "s"}`;
    }
    case "relic": {
      const name = addRelic(run);
      return name ? `reliquia: ${name}` : "no quedaban reliquias";
    }
    case "armor": {
      const before = run.armor;
      run.armor = Math.max(0, Math.min(5, run.armor + effect.amount));
      const delta = run.armor - before;
      return `${delta >= 0 ? "+" : ""}${delta} armadura`;
    }
    case "nothing":
      return "sin cambios";
  }
}
function chooseEventOption(run, optionId) {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (!run.currentEvent) {
    throw new Error("No event is open");
  }
  if (run.currentEvent.resolved) {
    throw new Error("This event was already resolved");
  }
  const event = getEvent(run.currentEvent.eventId);
  const option = event.options.find((entry) => entry.id === optionId);
  if (!option) {
    throw new Error(`Unknown event option: ${optionId}`);
  }
  if (option.requiresChips !== void 0 && run.chips < option.requiresChips) {
    throw new Error(`You need ${option.requiresChips} chips`);
  }
  const next = cloneRun(run);
  const effects = option.effects.map((effect) => applyEffect(next, effect)).filter((item) => item !== "sin cambios");
  const outcome = {
    message: `${option.label}: ${effects.join(", ") || "sin cambios"}.`,
    effects
  };
  next.currentEvent = {
    eventId: run.currentEvent.eventId,
    resolved: true,
    outcome
  };
  next.events.push({
    type: "event-resolved",
    eventId: run.currentEvent.eventId,
    optionId
  });
  return next;
}
function getEventOptions(event) {
  return event.options;
}

// src/content/rooms.ts
var COMBAT_NAMES = [
  "Open Office",
  "Server Room",
  "Parking Lot",
  "Print Room",
  "Meeting Room",
  "Data Center",
  "Warehouse",
  "Loading Dock",
  "File Room",
  "Stairwell",
  "Reception",
  "Copy Room"
];
var ELITE_NAMES = [
  "Audit Floor",
  "Blackout Wing",
  "War Room",
  "Compliance Bay",
  "Incident Room",
  "Boardroom",
  "Executive Floor"
];
var SHOP_NAMES = ["Supply Closet", "Vault", "Corner Store", "Pawn Shop", "Kiosk"];
var REST_NAMES = ["Break Room", "Rooftop", "Quiet Room", "Lounge", "Locker Room"];
var EVENT_NAMES = [
  "HR Office",
  "Coffee Machine",
  "Lost & Found",
  "Server Closet",
  "Mail Room",
  "Exit Interview",
  "Card Table",
  "Security Booth"
];
var TYPE_WEIGHTS = [
  { type: "combat", weight: 5 },
  { type: "event", weight: 2.6 },
  { type: "rest", weight: 1.6 },
  { type: "shop", weight: 1.3 },
  { type: "elite", weight: 1.1 }
];
function namesFor(type) {
  switch (type) {
    case "combat":
      return COMBAT_NAMES;
    case "elite":
      return ELITE_NAMES;
    case "shop":
      return SHOP_NAMES;
    case "rest":
      return REST_NAMES;
    case "event":
      return EVENT_NAMES;
    case "boss":
      return ["The House"];
  }
}
function createNamePicker(seed, type) {
  const names = namesFor(type);
  const rng = createRng(`${seed}:names:${type}`);
  let pool = rng.shuffle(names);
  const used = /* @__PURE__ */ new Map();
  return () => {
    if (pool.length === 0) {
      pool = rng.shuffle(names);
    }
    const base = pool.pop();
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    return count === 1 ? base : `${base} ${count}`;
  };
}
function rankForDepth(layer, layers) {
  const progress = layers <= 1 ? 0 : layer / (layers - 1);
  if (progress < 0.34) {
    return "rank1";
  }
  if (progress < 0.67) {
    return "rank2";
  }
  return "rank3";
}
function createEnemyPicker(seed) {
  const rng = createRng(`${seed}:enemies`);
  const used = /* @__PURE__ */ new Set();
  return (rank) => {
    const fresh = ENEMY_POOLS[rank].filter((id2) => !used.has(id2));
    const pool = fresh.length > 0 ? fresh : [...ENEMY_POOLS[rank]];
    const id = pool[rng.int(pool.length)];
    used.add(id);
    return id;
  };
}
function createEventPicker(seed) {
  const rng = createRng(`${seed}:events`);
  let pool = rng.shuffle([...EVENT_IDS]);
  return () => {
    if (pool.length === 0) {
      pool = rng.shuffle([...EVENT_IDS]);
    }
    return pool.pop();
  };
}
function pickType(rng, layer) {
  const isFirstStep = layer === 1;
  const pool = TYPE_WEIGHTS.filter((entry) => {
    if (isFirstStep) {
      return entry.type === "combat" || entry.type === "event";
    }
    return true;
  });
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng.next() * total;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll <= 0) {
      return entry.type;
    }
  }
  return "combat";
}
function position(index, count) {
  return count <= 1 ? 0.5 : index / (count - 1);
}
function link(room, targetId) {
  const next = room.next ?? [];
  if (!next.includes(targetId)) {
    next.push(targetId);
  }
  room.next = next;
}
function connectLayers(rng, previous, next) {
  for (let j = 0; j < next.length; j += 1) {
    const targetPosition = position(j, next.length);
    const candidates = previous.map((room, index) => ({
      room,
      distance: Math.abs(position(index, previous.length) - targetPosition)
    })).sort((left, right) => left.distance - right.distance);
    const extra = candidates.length > 1 && rng.next() < 0.45 ? 1 : 0;
    for (let k = 0; k <= extra; k += 1) {
      const candidate = candidates[k];
      if (candidate) {
        link(candidate.room, next[j].id);
      }
    }
  }
  for (let i = 0; i < previous.length; i += 1) {
    const room = previous[i];
    if ((room.next ?? []).length > 0) {
      continue;
    }
    const from = position(i, previous.length);
    const nearest = next.map((target, index) => ({ target, distance: Math.abs(position(index, next.length) - from) })).sort((left, right) => left.distance - right.distance)[0];
    if (nearest) {
      link(room, nearest.target.id);
    }
  }
}
function createActMap(seed, act = 1) {
  const actSeed = `${seed}:act:${act}`;
  const rng = createRng(`${actSeed}:layout`);
  const enemyPicker = createEnemyPicker(actSeed);
  const eventPicker = createEventPicker(actSeed);
  const boss = createBoss(seed, act);
  const namePickers = /* @__PURE__ */ new Map();
  const layers = 7 + rng.int(4);
  const layerSizes = [1];
  for (let layer = 1; layer < layers - 1; layer += 1) {
    const roll = rng.next();
    layerSizes.push(roll < 0.2 ? 1 : roll < 0.6 ? 2 : 3);
  }
  layerSizes.push(1);
  const rows = [];
  for (let layer = 0; layer < layers; layer += 1) {
    const rooms = [];
    for (let column = 0; column < layerSizes[layer]; column += 1) {
      const isLobby = layer === 0;
      const isBoss = layer === layers - 1;
      const type = isLobby ? "combat" : isBoss ? "boss" : pickType(rng, layer);
      const room = {
        id: `a${act}-r${layer}c${column}`,
        type,
        name: "",
        row: layer,
        column,
        next: []
      };
      if (isLobby) {
        room.name = "Lobby";
        room.enemyId = "intern";
      } else if (isBoss) {
        room.enemy = boss;
        room.enemyId = boss.id;
        room.name = boss.name;
      } else {
        if (!namePickers.has(type)) {
          namePickers.set(type, createNamePicker(actSeed, type));
        }
        room.name = namePickers.get(type)();
        if (type === "combat" || type === "elite") {
          room.enemyId = enemyPicker(type === "elite" ? "elite" : rankForDepth(layer, layers));
        } else if (type === "event") {
          room.eventId = eventPicker();
        }
      }
      rooms.push(room);
    }
    rows.push(rooms);
  }
  const middle = rows.slice(1, -1).flat();
  for (const required of ["shop", "rest", "event"]) {
    if (middle.some((room2) => room2.type === required)) {
      continue;
    }
    const candidates = middle.filter((room2) => room2.type === "combat" || room2.type === "elite");
    if (candidates.length === 0) {
      continue;
    }
    const room = candidates[rng.int(candidates.length)];
    if (!namePickers.has(required)) {
      namePickers.set(required, createNamePicker(actSeed, required));
    }
    room.type = required;
    room.enemyId = void 0;
    room.name = namePickers.get(required)();
    if (required === "event") {
      room.eventId = eventPicker();
    }
  }
  for (let layer = 0; layer < rows.length - 1; layer += 1) {
    connectLayers(rng, rows[layer], rows[layer + 1]);
  }
  return rows.flat();
}
function createActOneRooms(seed = "act-one") {
  return createActMap(seed, 1);
}

// src/shop.ts
function pickCard(rng, source) {
  const base = createStandardDeck()[rng.int(52)];
  const bonusChips = rng.int(4);
  return {
    ...base,
    id: `${base.id}-${source}`,
    ...bonusChips > 0 ? { bonusChips } : {}
  };
}
function cardName(card) {
  return `${card.rank}${SUIT_SYMBOLS[card.suit]}${card.bonusChips ? ` +${card.bonusChips}` : ""}`;
}
function cardPrice(card) {
  return 6 + Math.floor(rankValue(card.rank) / 4) + (card.bonusChips ?? 0) * 3;
}
function relicDescription(relic) {
  const parts = [];
  if (relic.chips) {
    parts.push(`+${relic.chips} chips`);
  }
  if (relic.mult) {
    parts.push(`+${relic.mult} mult`);
  }
  return parts.join(" \xB7 ");
}
function roomKey(run) {
  return run.rooms[run.roomIndex]?.id ?? String(run.roomIndex);
}
function createHealCards(run, amount, source) {
  const rng = createRng(`${run.seed}:${source}`);
  return Array.from({ length: amount }, (_, index) => {
    const base = createStandardDeck()[rng.int(52)];
    return { ...base, id: `${base.id}-${source}-${index}` };
  });
}
function generateShop(run) {
  const key = roomKey(run);
  const rng = createRng(`${run.seed}:shop:${key}`);
  const items = [];
  for (let index = 0; index < 2; index += 1) {
    const source = `shop-${key}-card-${index}`;
    const card = pickCard(rng, source);
    items.push({
      id: source,
      kind: "card",
      name: cardName(card),
      description: "Agrega esta carta a tu mazo.",
      price: cardPrice(card),
      sold: false,
      card
    });
  }
  const availableRelics = RELIC_POOL.filter(
    (relic) => !run.relics.some((owned) => owned.id === relic.id)
  );
  if (availableRelics.length > 0) {
    const relic = availableRelics[rng.int(availableRelics.length)];
    items.push({
      id: `shop-${key}-relic`,
      kind: "relic",
      name: relic.name,
      description: relicDescription(relic),
      price: relicPrice(relic),
      sold: false,
      relic
    });
  }
  items.push({
    id: `shop-${key}-heal`,
    kind: "heal",
    name: "Vendaje",
    description: "Agrega 3 cartas a tu mazo.",
    price: 8,
    sold: false,
    healAmount: 3
  });
  return items;
}
function generateRewards(run) {
  const key = roomKey(run);
  const rng = createRng(`${run.seed}:reward:${key}`);
  return Array.from({ length: 3 }, (_, index) => {
    const source = `reward-${key}-${index}`;
    return { id: source, card: pickCard(rng, source) };
  });
}
function buyShopItem(run, itemId) {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (!run.shop) {
    throw new Error("No shop is open");
  }
  const next = cloneRun(run);
  const item = next.shop.find((entry) => entry.id === itemId);
  if (!item) {
    throw new Error(`Unknown shop item: ${itemId}`);
  }
  if (item.sold) {
    throw new Error("This item is already sold");
  }
  if (next.chips < item.price) {
    throw new Error("Not enough chips");
  }
  item.sold = true;
  next.chips -= item.price;
  if (item.kind === "card" && item.card) {
    next.deck.push(item.card);
  } else if (item.kind === "relic" && item.relic) {
    next.relics.push(item.relic);
  } else if (item.kind === "heal" && item.healAmount) {
    next.deck.push(...createHealCards(next, item.healAmount, `heal-${roomKey(next)}-${item.id}`));
  }
  next.events.push({ type: "item-bought", itemId: item.id, price: item.price });
  return next;
}
function claimReward(run, rewardId) {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (!run.pendingReward) {
    throw new Error("There is no pending reward");
  }
  const reward = run.pendingReward.find((entry) => entry.id === rewardId);
  if (!reward) {
    throw new Error(`Unknown reward: ${rewardId}`);
  }
  const next = cloneRun(run);
  next.deck.push(reward.card);
  next.pendingReward = null;
  next.events.push({ type: "reward-claimed", cardId: reward.card.id });
  return advanceAfterRoom(next);
}
function skipReward(run) {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (!run.pendingReward) {
    throw new Error("There is no pending reward");
  }
  const next = cloneRun(run);
  next.pendingReward = null;
  next.events.push({ type: "reward-skipped" });
  return advanceAfterRoom(next);
}
function useRest(run) {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (run.currentCombat) {
    throw new Error("Finish the combat before resting");
  }
  if (!run.roomEntered) {
    throw new Error("Enter the room before resting");
  }
  const room = run.rooms[run.roomIndex];
  if (!room || room.type !== "rest") {
    throw new Error("The current room is not a rest room");
  }
  if (run.restUsed) {
    throw new Error("This rest room was already used");
  }
  const next = cloneRun(run);
  const cards = createHealCards(next, 3, `rest-${roomKey(next)}`);
  next.deck.push(...cards);
  next.armor = Math.min(5, next.armor + 1);
  next.restUsed = true;
  next.events.push({ type: "rest-used", healed: cards.length });
  return next;
}

// src/run.ts
function normalizeRooms(rooms) {
  if (rooms.length === 0) {
    throw new Error("A run requires at least one room");
  }
  const nextRooms = rooms.map((room, index) => ({
    ...room,
    next: room.next ? [...room.next] : rooms[index + 1] ? [rooms[index + 1].id] : []
  }));
  const ids = new Set(nextRooms.map((room) => room.id));
  for (const room of nextRooms) {
    for (const id of room.next ?? []) {
      if (!ids.has(id)) {
        throw new Error(`Room ${room.id} points to unknown room ${id}`);
      }
    }
  }
  return nextRooms;
}
function createRun(options) {
  const rooms = options.rooms ? normalizeRooms(options.rooms) : createActMap(options.seed);
  return {
    seed: options.seed,
    deck: [...options.deck ?? createStarterDeck()],
    relics: [...options.relics ?? []],
    chips: 0,
    totalChipsEarned: 0,
    act: 1,
    armor: 2,
    endless: options.endless ?? !options.rooms,
    roomIndex: 0,
    rooms,
    roomEntered: false,
    pendingChoice: false,
    visitedRoomIds: [],
    clearedRoomIds: [],
    currentCombat: null,
    currentEvent: null,
    shop: null,
    pendingReward: null,
    restUsed: false,
    status: "active",
    events: [{ type: "run-started", seed: options.seed }]
  };
}
function getCurrentRoom(run) {
  const room = run.rooms[run.roomIndex];
  if (!room) {
    throw new Error("The run has no current room");
  }
  return room;
}
function getNextRoomIds(run) {
  return [...getCurrentRoom(run).next ?? []];
}
function getNextRooms(run) {
  const ids = getNextRoomIds(run);
  return ids.map((id) => {
    const room = run.rooms.find((candidate) => candidate.id === id);
    if (!room) {
      throw new Error(`Unknown room: ${id}`);
    }
    return room;
  });
}
function startRoom(run, enemies = ENEMIES) {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (run.pendingChoice) {
    throw new Error("Choose the next room first");
  }
  if (run.currentCombat) {
    throw new Error("A combat is already in progress");
  }
  if (run.currentEvent) {
    throw new Error("Resolve the current event first");
  }
  if (run.pendingReward) {
    throw new Error("Claim or skip the pending reward first");
  }
  if (run.roomEntered) {
    throw new Error("The current room was already entered");
  }
  const room = getCurrentRoom(run);
  const next = cloneRun(run);
  next.roomEntered = true;
  next.shop = null;
  next.pendingReward = null;
  next.restUsed = false;
  next.currentEvent = null;
  if (!next.visitedRoomIds.includes(room.id)) {
    next.visitedRoomIds.push(room.id);
  }
  next.events.push({ type: "room-entered", roomId: room.id, roomName: room.name });
  if (room.type === "shop") {
    next.shop = generateShop(next);
    next.events.push({
      type: "shop-entered",
      itemIds: next.shop.map((item) => item.id)
    });
    return next;
  }
  if (room.type === "rest") {
    return next;
  }
  if (room.type === "event") {
    if (!room.eventId) {
      throw new Error(`Room ${room.id} requires an event`);
    }
    next.currentEvent = {
      eventId: room.eventId,
      resolved: false,
      outcome: null
    };
    return next;
  }
  if (!room.enemyId) {
    throw new Error(`Room ${room.id} requires an enemy`);
  }
  const enemy = room.enemy ?? enemies[room.enemyId];
  if (!enemy) {
    throw new Error(`Unknown enemy: ${room.enemyId}`);
  }
  next.currentCombat = startCombat({
    deck: next.deck,
    enemy,
    seed: `${next.seed}:room:${room.id}`,
    armor: next.armor,
    relics: next.relics,
    stake: 4 + next.act
  });
  return next;
}
function markCleared2(run, roomId) {
  if (!run.clearedRoomIds.includes(roomId)) {
    run.clearedRoomIds.push(roomId);
  }
}
function startNextAct(run, clearedRoomId) {
  const next = cloneRun(run);
  markCleared2(next, clearedRoomId);
  next.act += 1;
  next.rooms = createActMap(next.seed, next.act);
  next.roomIndex = 0;
  next.roomEntered = false;
  next.pendingChoice = false;
  next.currentCombat = null;
  next.currentEvent = null;
  next.shop = null;
  next.pendingReward = null;
  next.restUsed = false;
  next.status = "active";
  next.events.push({ type: "act-completed", act: next.act - 1 });
  return next;
}
function resolveCombat(run, combat) {
  if (!combat) {
    return run;
  }
  const room = getCurrentRoom(run);
  const next = cloneRun(run);
  next.deck = getRemainingDeck(combat);
  next.armor = combat.armor;
  next.currentCombat = null;
  if (combat.status === "won") {
    const greedy = combat.enemy.modifiers?.includes("greedy") ?? false;
    const reward = Math.max(0, combat.enemy.rewardChips - (greedy ? 10 : 0));
    next.chips += reward;
    next.totalChipsEarned += reward;
    next.events.push({
      type: "combat-won",
      enemyId: combat.enemy.id,
      rewardChips: reward
    });
    if (room.type === "boss") {
      if (next.endless) {
        return startNextAct(next, room.id);
      }
      next.status = "won";
      markCleared2(next, room.id);
      next.events.push({ type: "run-won" });
    } else {
      next.pendingReward = generateRewards(next);
    }
  } else if (combat.status === "retreated") {
    next.events.push({ type: "combat-retreated", enemyId: combat.enemy.id });
    if (room.type === "boss") {
      next.status = "lost";
      next.events.push({ type: "run-lost" });
    } else {
      return advanceAfterRoom(next);
    }
  } else if (combat.status === "lost") {
    next.status = "lost";
    next.events.push({ type: "run-lost" });
  }
  return next;
}
function applyCombatAction(run, action) {
  if (!run.currentCombat) {
    throw new Error("No combat in progress");
  }
  const next = cloneRun(run);
  next.currentCombat = action(next.currentCombat);
  return next.currentCombat.status === "active" ? next : resolveCombat(next, next.currentCombat);
}
function hitRun(run) {
  return applyCombatAction(run, hit);
}
function standRun(run) {
  return applyCombatAction(run, stand);
}
function doubleRun(run) {
  return applyCombatAction(run, double);
}
function mulliganRun(run) {
  return applyCombatAction(run, mulligan);
}
function nextRoundRun(run) {
  return applyCombatAction(run, nextRound);
}
function retreatRun(run) {
  if (!run.currentCombat) {
    throw new Error("No combat in progress");
  }
  const next = cloneRun(run);
  next.currentCombat = retreatCombat(next.currentCombat);
  return resolveCombat(next, next.currentCombat);
}
function advanceRoom(run) {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (run.pendingChoice) {
    throw new Error("Choose the next room first");
  }
  if (run.currentCombat) {
    throw new Error("Finish the combat before advancing");
  }
  if (run.pendingReward) {
    throw new Error("Claim or skip the reward first");
  }
  if (run.currentEvent && !run.currentEvent.resolved) {
    throw new Error("Resolve the event before advancing");
  }
  return advanceAfterRoom(run);
}
function chooseRoom(run, roomId) {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (!run.pendingChoice) {
    throw new Error("There is no room choice pending");
  }
  const current = getCurrentRoom(run);
  const exits = current.next ?? [];
  if (!exits.includes(roomId)) {
    throw new Error(`Room ${roomId} is not reachable from ${current.id}`);
  }
  const targetIndex = run.rooms.findIndex((room) => room.id === roomId);
  if (targetIndex < 0) {
    throw new Error(`Unknown room: ${roomId}`);
  }
  const next = cloneRun(run);
  next.roomIndex = targetIndex;
  next.pendingChoice = false;
  next.roomEntered = false;
  next.currentCombat = null;
  next.currentEvent = null;
  next.shop = null;
  next.pendingReward = null;
  next.restUsed = false;
  next.events.push({ type: "room-chosen", roomId });
  return next;
}
function getRunSummary(run) {
  return {
    status: run.status,
    chips: run.chips,
    totalChipsEarned: run.totalChipsEarned,
    deckSize: run.deck.length,
    relics: run.relics.length,
    roomIndex: run.roomIndex,
    roomName: getCurrentRoom(run).name,
    roomsCleared: run.clearedRoomIds.length,
    act: run.act,
    armor: run.armor
  };
}

// src/version.ts
var ENGINE_VERSION = "0.8.0";

// src/replay.ts
function applyAction(run, action) {
  switch (action.type) {
    case "enter":
      return startRoom(run);
    case "choose":
      return chooseRoom(run, action.roomId);
    case "hit":
      return hitRun(run);
    case "stand":
      return standRun(run);
    case "double":
      return doubleRun(run);
    case "mulligan":
      return mulliganRun(run);
    case "deal":
      return nextRoundRun(run);
    case "retreat":
      return retreatRun(run);
    case "buy":
      return buyShopItem(run, action.itemId);
    case "rest":
      return useRest(run);
    case "event":
      return chooseEventOption(run, action.optionId);
    case "claim":
      return claimReward(run, action.rewardId);
    case "skip":
      return skipReward(run);
    case "advance":
      return advanceRoom(run);
  }
}
function scoreRun(run) {
  const roomsCleared = run.clearedRoomIds.length;
  const score = run.totalChipsEarned + run.deck.length * 5 + roomsCleared * 10 + run.act * 100 + (run.status === "won" ? 100 : 0) + run.relics.length * 8;
  return {
    score,
    status: run.status,
    totalChipsEarned: run.totalChipsEarned,
    deckSize: run.deck.length,
    roomsCleared,
    relics: run.relics.length,
    act: run.act
  };
}
function replayRun(log) {
  if (log.version !== 1) {
    throw new Error(`Unsupported run log version: ${log.version}`);
  }
  if (log.engineVersion !== ENGINE_VERSION) {
    throw new Error(
      `Engine version mismatch: expected ${ENGINE_VERSION}, received ${log.engineVersion}`
    );
  }
  let run = createRun({ seed: log.seed });
  for (const action of log.actions) {
    run = applyAction(run, action);
  }
  return scoreRun(run);
}
export {
  BLACKJACK_TARGET,
  BOSS_ARCHETYPES,
  BOSS_MODIFIERS,
  DEALER_STANDS_ON,
  ENEMIES,
  ENEMY_POOLS,
  ENGINE_VERSION,
  EVENTS,
  EVENT_IDS,
  RANKS,
  RELIC_POOL,
  SUITS,
  SUIT_SYMBOLS,
  WEAK_SUIT_BONUS,
  advanceRoom,
  buyShopItem,
  cardValue,
  chooseEventOption,
  chooseRoom,
  claimReward,
  createActMap,
  createActOneRooms,
  createBoss,
  createRng,
  createRun,
  createStandardDeck,
  createStarterDeck,
  dealerShouldHit,
  double,
  doubleRun,
  enemiesForRank,
  generateRewards,
  generateShop,
  getBossModifier,
  getCurrentRoom,
  getEnemy,
  getEvent,
  getEventOptions,
  getNextRoomIds,
  getNextRooms,
  getRemainingDeck,
  getRunSummary,
  handValue,
  hashSeed,
  hit,
  hitRun,
  isBust,
  isCombatOver,
  isNaturalBlackjack,
  mulligan,
  mulliganRun,
  nextRound,
  nextRoundRun,
  rankValue,
  relicPrice,
  replayRun,
  retreatCombat,
  retreatRun,
  rollCriticalMultiplier,
  scoreBlackjackHand,
  scoreRun,
  skipReward,
  stand,
  standRun,
  startCombat,
  startRoom,
  useRest
};
//# sourceMappingURL=index.js.map