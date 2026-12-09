// src/types.ts
var SUITS = ["hearts", "diamonds", "clubs", "spades"];
var RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
var SUIT_SYMBOLS = {
  hearts: "\u2665",
  diamonds: "\u2666",
  clubs: "\u2663",
  spades: "\u2660"
};
var HAND_RANK_ORDER = [
  "high-card",
  "pair",
  "two-pair",
  "three-of-a-kind",
  "straight",
  "flush",
  "full-house",
  "four-of-a-kind",
  "straight-flush"
];

// src/cards.ts
var RANK_CHIPS = {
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
function cardChips(card) {
  return RANK_CHIPS[card.rank] + (card.bonusChips ?? 0);
}

// src/poker.ts
var BASE_CHIPS = {
  "high-card": 5,
  pair: 10,
  "two-pair": 20,
  "three-of-a-kind": 30,
  straight: 30,
  flush: 35,
  "full-house": 40,
  "four-of-a-kind": 60,
  "straight-flush": 100
};
function handRankValue(rank) {
  return HAND_RANK_ORDER.indexOf(rank);
}
function evaluateHand(cards) {
  if (cards.length < 1 || cards.length > 5) {
    throw new Error("evaluateHand requires between one and five cards");
  }
  if (new Set(cards.map((card) => card.id)).size !== cards.length) {
    throw new Error("Cards must be unique");
  }
  const groupsByRank = /* @__PURE__ */ new Map();
  for (const card of cards) {
    const group = groupsByRank.get(card.rank) ?? [];
    group.push(card);
    groupsByRank.set(card.rank, group);
  }
  const groups = [...groupsByRank.values()].sort((left, right) => {
    if (left.length !== right.length) {
      return right.length - left.length;
    }
    return rankValue(right[0].rank) - rankValue(left[0].rank);
  });
  const counts = groups.map((group) => group.length);
  let rank;
  let scoringCards;
  if (cards.length === 5) {
    const firstSuit = cards[0].suit;
    const isFlush = cards.every((card) => card.suit === firstSuit);
    const values = cards.map((card) => rankValue(card.rank)).sort((left, right) => left - right);
    const uniqueValues = [...new Set(values)];
    const isWheel = uniqueValues.length === 5 && uniqueValues.join(",") === "2,3,4,5,14";
    const isStraight = uniqueValues.length === 5 && (values[4] - values[0] === 4 || isWheel);
    if (isStraight && isFlush) {
      rank = "straight-flush";
      scoringCards = [...cards];
    } else if (counts[0] === 4) {
      rank = "four-of-a-kind";
      scoringCards = [...groups[0]];
    } else if (counts[0] === 3 && counts[1] === 2) {
      rank = "full-house";
      scoringCards = [...cards];
    } else if (isFlush) {
      rank = "flush";
      scoringCards = [...cards];
    } else if (isStraight) {
      rank = "straight";
      scoringCards = [...cards];
    } else if (counts[0] === 3) {
      rank = "three-of-a-kind";
      scoringCards = [...groups[0]];
    } else if (counts[0] === 2 && counts[1] === 2) {
      rank = "two-pair";
      scoringCards = [...groups[0], ...groups[1]];
    } else if (counts[0] === 2) {
      rank = "pair";
      scoringCards = [...groups[0]];
    } else {
      rank = "high-card";
      const highest = [...cards].sort(
        (left, right) => rankValue(right.rank) - rankValue(left.rank)
      )[0];
      scoringCards = [highest];
    }
  } else if (counts[0] === 4) {
    rank = "four-of-a-kind";
    scoringCards = [...groups[0]];
  } else if (counts[0] === 3) {
    rank = "three-of-a-kind";
    scoringCards = [...groups[0]];
  } else if (counts[0] === 2 && counts[1] === 2) {
    rank = "two-pair";
    scoringCards = [...groups[0], ...groups[1]];
  } else if (counts[0] === 2) {
    rank = "pair";
    scoringCards = [...groups[0]];
  } else {
    rank = "high-card";
    const highest = [...cards].sort(
      (left, right) => rankValue(right.rank) - rankValue(left.rank)
    )[0];
    scoringCards = [highest];
  }
  return {
    rank,
    scoringCards,
    baseChips: BASE_CHIPS[rank]
  };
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

// src/scoring.ts
function scoreHand(hand, options = {}) {
  const cardChipsTotal = hand.scoringCards.reduce((total, card) => total + cardChips(card), 0);
  const relicChips = options.relics?.reduce((total, relic) => total + (relic.chips ?? 0), 0) ?? 0;
  const relicMult = options.relics?.reduce((total, relic) => total + (relic.mult ?? 0), 0) ?? 0;
  const weakCards = options.weakSuit ? hand.scoringCards.filter((card) => card.suit === options.weakSuit).length : 0;
  const chips = hand.baseChips + cardChipsTotal + relicChips;
  const mult = 1 + weakCards + relicMult;
  return {
    chips,
    mult,
    damage: chips * mult,
    weakCards
  };
}

// src/combat.ts
var HAND_SIZE = 5;
var MAX_ARMOR = 5;
function cloneCombat(state) {
  return {
    ...state,
    deck: [...state.deck],
    drawPile: [...state.drawPile],
    hand: [...state.hand],
    discardPile: [...state.discardPile],
    relics: [...state.relics],
    modifiers: [...state.modifiers],
    events: [...state.events]
  };
}
function drawToHand(state) {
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
function removeCardsFromDeck(state, count) {
  const lost = [];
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
function selectCards(state, cardIds) {
  if (cardIds.length < 1 || cardIds.length > HAND_SIZE) {
    throw new Error("Select between one and five cards");
  }
  if (new Set(cardIds).size !== cardIds.length) {
    throw new Error("Card ids must be unique");
  }
  const cards = [];
  for (const id of cardIds) {
    const card = state.hand.find((item) => item.id === id);
    if (!card) {
      throw new Error(`Card ${id} is not in hand`);
    }
    cards.push(card);
  }
  return cards;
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
function startCombat(options) {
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
  const modifiers = [...enemy.modifiers ?? []];
  const state = {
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
    events: []
  };
  drawToHand(state);
  state.events.push({
    type: "combat-started",
    enemyId: enemy.id,
    hand: state.hand.map((card) => card.id)
  });
  return state;
}
function playHand(state, cardIds) {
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
    relics: next.relics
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
    cardIds: [...cardIds]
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
    armorLost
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
function discardCards(state, cardIds) {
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
function retreatCombat(state) {
  if (state.status !== "active") {
    throw new Error(`Combat is already ${state.status}`);
  }
  const next = cloneCombat(state);
  next.status = "retreated";
  next.events.push({ type: "combat-retreated" });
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
        description: "Gan\xE1s 30 fichas y una carta nueva.",
        effects: [
          { type: "chips", amount: 30 },
          { type: "add-card", count: 1 }
        ]
      },
      {
        id: "negotiate",
        label: "Negociar",
        description: "Gan\xE1s 45 fichas, pero perd\xE9s una carta del mazo.",
        effects: [
          { type: "chips", amount: 45 },
          { type: "remove-card", count: 1 }
        ]
      },
      {
        id: "decline",
        label: "Rechazar",
        description: "No pasa nada. Segu\xEDs con tu mazo intacto.",
        effects: [{ type: "nothing" }]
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
        description: "Perd\xE9s una carta, pero te dejan seguir.",
        effects: [{ type: "remove-card", count: 1 }]
      },
      {
        id: "bribe",
        label: "Coimear",
        description: "Pag\xE1s 20 fichas y no revisan nada.",
        requiresChips: 20,
        effects: [{ type: "chips", amount: -20 }]
      },
      {
        id: "refuse",
        label: "Negarte",
        description: "Te multan con 10 fichas.",
        effects: [{ type: "chips", amount: -10 }]
      }
    ]
  },
  "lost-drawer": {
    id: "lost-drawer",
    title: "El caj\xF3n olvidado",
    body: "Encontr\xE1s un caj\xF3n con cosas de alguien que se fue hace a\xF1os. Hay una reliquia y varias cartas.",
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
        description: "Agreg\xE1s una carta, pero perd\xE9s dos.",
        effects: [
          { type: "add-card", count: 1 },
          { type: "remove-card", count: 2 }
        ]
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
        description: "Gan\xE1s 40 fichas, pero perd\xE9s dos cartas.",
        effects: [
          { type: "chips", amount: 40 },
          { type: "remove-card", count: 2 }
        ]
      },
      {
        id: "leave",
        label: "Irte",
        description: "No gan\xE1s nada, pero el mazo queda intacto.",
        effects: [{ type: "nothing" }]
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
        description: "Gan\xE1s 8 fichas, pero perd\xE9s una carta.",
        effects: [
          { type: "chips", amount: 8 },
          { type: "remove-card", count: 1 }
        ]
      },
      {
        id: "walk",
        label: "Seguir caminando",
        description: "No pasa nada.",
        effects: [{ type: "nothing" }]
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
        description: "Gan\xE1s una carta y 10 fichas.",
        effects: [
          { type: "add-card", count: 1 },
          { type: "chips", amount: 10 }
        ]
      },
      {
        id: "diplomatic",
        label: "Ser diplom\xE1tico",
        description: "Gan\xE1s 25 fichas.",
        effects: [{ type: "chips", amount: 25 }]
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
      run.armor = Math.min(5, run.armor + effect.amount);
      return `+${run.armor - before} armadura`;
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
  "Loading Dock"
];
var ELITE_NAMES = [
  "Audit Floor",
  "Blackout Wing",
  "War Room",
  "Compliance Bay",
  "Incident Room",
  "Boardroom"
];
var SHOP_NAMES = ["Supply Closet", "Vault", "Corner Store"];
var REST_NAMES = ["Break Room", "Rooftop", "Quiet Room"];
var EVENT_NAMES = [
  "HR Office",
  "Coffee Machine",
  "Lost & Found",
  "Server Closet",
  "Mail Room",
  "Exit Interview"
];
var ROW_TYPES = {
  1: ["combat", "combat"],
  2: ["combat", "combat", "event"],
  3: ["combat", "elite", "event"],
  4: ["combat", "shop", "rest"],
  5: ["combat", "elite", "event"],
  6: ["combat", "rest", "shop"],
  7: ["elite", "elite", "event"]
};
var ROW_COUNTS = [1, 2, 3, 2, 3, 2, 3, 2, 1];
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
  return () => {
    if (pool.length === 0) {
      pool = rng.shuffle(names);
    }
    return pool.pop();
  };
}
function rankForRow(row) {
  if (row <= 2) {
    return "rank1";
  }
  if (row <= 5) {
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
function connectRows(previous, next) {
  if (previous.length === 1) {
    previous[0].next = next.map((room) => room.id);
    return;
  }
  for (const room of previous) {
    const position = (room.column ?? 0) / Math.max(1, previous.length - 1);
    const targets = next.filter((candidate) => {
      const candidatePosition = (candidate.column ?? 0) / Math.max(1, next.length - 1);
      return Math.abs(position - candidatePosition) <= 0.55;
    });
    room.next = (targets.length > 0 ? targets : [next[0]]).map((target) => target.id);
  }
  for (const candidate of next) {
    const hasIncoming = previous.some((room) => room.next?.includes(candidate.id));
    if (hasIncoming) {
      continue;
    }
    const nearest = previous.reduce(
      (best, room) => {
        const roomPosition = (room.column ?? 0) / Math.max(1, previous.length - 1);
        const candidatePosition = (candidate.column ?? 0) / Math.max(1, next.length - 1);
        const distance = Math.abs(roomPosition - candidatePosition);
        return distance < best.distance ? { room, distance } : best;
      },
      { room: previous[0], distance: Number.POSITIVE_INFINITY }
    );
    nearest.room.next = [...nearest.room.next ?? [], candidate.id];
  }
}
function createActMap(seed, act = 1) {
  const actSeed = `${seed}:act:${act}`;
  const rng = createRng(`${actSeed}:layout`);
  const enemyPicker = createEnemyPicker(actSeed);
  const eventPicker = createEventPicker(actSeed);
  const boss = createBoss(seed, act);
  const namePickers = /* @__PURE__ */ new Map();
  const rows = [];
  for (let row = 0; row < ROW_COUNTS.length; row += 1) {
    const count = ROW_COUNTS[row];
    const types = row === 0 ? ["combat"] : row === ROW_COUNTS.length - 1 ? ["boss"] : rng.shuffle([...ROW_TYPES[row]]);
    const rooms = [];
    for (let column = 0; column < count; column += 1) {
      const type = types[column];
      let name;
      if (row === 0) {
        name = "Lobby";
      } else if (type === "boss") {
        name = "The House";
      } else {
        if (!namePickers.has(type)) {
          namePickers.set(type, createNamePicker(actSeed, type));
        }
        name = namePickers.get(type)();
      }
      const room = {
        id: `a${act}-r${row}c${column}`,
        type,
        name,
        row,
        column,
        next: []
      };
      if (row === 0) {
        room.enemyId = "intern";
      } else if (type === "combat" || type === "elite") {
        room.enemyId = enemyPicker(type === "elite" ? "elite" : rankForRow(row));
      } else if (type === "event") {
        room.eventId = eventPicker();
      } else if (type === "boss") {
        room.enemy = boss;
        room.enemyId = boss.id;
        room.name = boss.name;
      }
      rooms.push(room);
    }
    rows.push(rooms);
  }
  for (let row = 0; row < rows.length - 1; row += 1) {
    connectRows(rows[row], rows[row + 1]);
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
    relics: next.relics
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
function playRunHand(run, cardIds) {
  if (!run.currentCombat) {
    throw new Error("No combat in progress");
  }
  const next = cloneRun(run);
  next.currentCombat = playHand(next.currentCombat, cardIds);
  return next.currentCombat.status === "active" ? next : resolveCombat(next, next.currentCombat);
}
function discardRunCards(run, cardIds) {
  if (!run.currentCombat) {
    throw new Error("No combat in progress");
  }
  const next = cloneRun(run);
  next.currentCombat = discardCards(next.currentCombat, cardIds);
  return next;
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
var ENGINE_VERSION = "0.6.0";

// src/replay.ts
function applyAction(run, action) {
  switch (action.type) {
    case "enter":
      return startRoom(run);
    case "choose":
      return chooseRoom(run, action.roomId);
    case "play":
      return playRunHand(run, action.cardIds);
    case "discard":
      return discardRunCards(run, action.cardIds);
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
  BOSS_ARCHETYPES,
  BOSS_MODIFIERS,
  ENEMIES,
  ENEMY_POOLS,
  ENGINE_VERSION,
  EVENTS,
  EVENT_IDS,
  HAND_RANK_ORDER,
  HAND_SIZE,
  RANKS,
  RELIC_POOL,
  SUITS,
  SUIT_SYMBOLS,
  advanceRoom,
  buyShopItem,
  cardChips,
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
  discardCards,
  discardRunCards,
  enemiesForRank,
  evaluateHand,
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
  handRankValue,
  hashSeed,
  isCombatOver,
  playHand,
  playRunHand,
  rankValue,
  relicPrice,
  replayRun,
  retreatCombat,
  retreatRun,
  scoreHand,
  scoreRun,
  skipReward,
  startCombat,
  startRoom,
  useRest
};
//# sourceMappingURL=index.js.map