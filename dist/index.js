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
var STARTER_RANKS = ["2", "3", "4", "5", "6"];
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
function cloneCombat(state) {
  return {
    ...state,
    deck: [...state.deck],
    drawPile: [...state.drawPile],
    hand: [...state.hand],
    discardPile: [...state.discardPile],
    relics: [...state.relics],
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
function startCombat(options) {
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
  next.enemyHp = Math.max(0, next.enemyHp - score.damage);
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
  const lost = removeCardsFromDeck(next, next.enemy.attack);
  next.events.push({
    type: "enemy-attacked",
    cardsLost: lost.map((card) => card.id)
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

// src/content/enemies.ts
var ENEMIES = {
  intern: {
    id: "intern",
    name: "The Intern",
    maxHp: 40,
    attack: 1,
    weakSuit: "hearts",
    rewardChips: 10
  },
  legacy: {
    id: "legacy",
    name: "Legacy Monolith",
    maxHp: 55,
    attack: 2,
    weakSuit: "diamonds",
    rewardChips: 12
  },
  spike: {
    id: "spike",
    name: "Traffic Spike",
    maxHp: 70,
    attack: 2,
    weakSuit: "clubs",
    rewardChips: 14
  },
  auditor: {
    id: "auditor",
    name: "The Auditor",
    maxHp: 85,
    attack: 2,
    weakSuit: "spades",
    rewardChips: 18
  },
  blackout: {
    id: "blackout",
    name: "Blackout",
    maxHp: 100,
    attack: 3,
    weakSuit: "hearts",
    rewardChips: 20
  },
  "the-house": {
    id: "the-house",
    name: "The House",
    maxHp: 150,
    attack: 3,
    weakSuit: "spades",
    rewardChips: 50
  }
};
function getEnemy(id) {
  const enemy = ENEMIES[id];
  if (!enemy) {
    throw new Error(`Unknown enemy: ${id}`);
  }
  return enemy;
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

// src/content/rooms.ts
function createActOneRooms() {
  return [
    { id: "lobby", type: "combat", name: "Lobby", enemyId: "intern" },
    { id: "open-office", type: "combat", name: "Open Office", enemyId: "legacy" },
    { id: "supply-closet", type: "shop", name: "Supply Closet" },
    { id: "server-room", type: "combat", name: "Server Room", enemyId: "spike" },
    { id: "break-room", type: "rest", name: "Break Room" },
    { id: "audit-floor", type: "elite", name: "Audit Floor", enemyId: "auditor" },
    { id: "vault", type: "shop", name: "Vault" },
    { id: "the-house", type: "boss", name: "The House", enemyId: "the-house" }
  ];
}

// src/run-utils.ts
function cloneRun(run) {
  return {
    ...run,
    deck: [...run.deck],
    relics: [...run.relics],
    rooms: [...run.rooms],
    events: [...run.events],
    shop: run.shop ? run.shop.map((item) => ({ ...item })) : null,
    pendingReward: run.pendingReward ? run.pendingReward.map((reward) => ({ ...reward })) : null
  };
}
function advanceAfterRoom(run) {
  const next = cloneRun(run);
  next.roomIndex += 1;
  next.roomEntered = false;
  next.currentCombat = null;
  next.shop = null;
  next.pendingReward = null;
  next.restUsed = false;
  if (next.roomIndex >= next.rooms.length) {
    next.status = "won";
    next.events.push({ type: "run-won" });
  }
  return next;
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
function createHealCards(run, amount, source) {
  const rng = createRng(`${run.seed}:${source}`);
  return Array.from({ length: amount }, (_, index) => {
    const base = createStandardDeck()[rng.int(52)];
    return { ...base, id: `${base.id}-${source}-${index}` };
  });
}
function generateShop(run) {
  const rng = createRng(`${run.seed}:shop:${run.roomIndex}`);
  const items = [];
  for (let index = 0; index < 2; index += 1) {
    const source = `shop-${run.roomIndex}-card-${index}`;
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
      id: `shop-${run.roomIndex}-relic`,
      kind: "relic",
      name: relic.name,
      description: relicDescription(relic),
      price: relicPrice(relic),
      sold: false,
      relic
    });
  }
  items.push({
    id: `shop-${run.roomIndex}-heal`,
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
  const rng = createRng(`${run.seed}:reward:${run.roomIndex}`);
  return Array.from({ length: 3 }, (_, index) => {
    const source = `reward-${run.roomIndex}-${index}`;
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
    next.deck.push(...createHealCards(next, item.healAmount, `heal-${next.roomIndex}-${item.id}`));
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
  const cards = createHealCards(next, 3, `rest-${next.roomIndex}`);
  next.deck.push(...cards);
  next.restUsed = true;
  next.events.push({ type: "rest-used", healed: cards.length });
  return next;
}

// src/run.ts
function createRun(options) {
  const rooms = options.rooms ? [...options.rooms] : createActOneRooms();
  if (rooms.length === 0) {
    throw new Error("A run requires at least one room");
  }
  return {
    seed: options.seed,
    deck: [...options.deck ?? createStarterDeck()],
    relics: [...options.relics ?? []],
    chips: 0,
    totalChipsEarned: 0,
    roomIndex: 0,
    rooms,
    roomEntered: false,
    currentCombat: null,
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
function startRoom(run, enemies = ENEMIES) {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (run.currentCombat) {
    throw new Error("A combat is already in progress");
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
  if (!room.enemyId) {
    throw new Error(`Room ${room.id} requires an enemy`);
  }
  const enemy = enemies[room.enemyId];
  if (!enemy) {
    throw new Error(`Unknown enemy: ${room.enemyId}`);
  }
  next.currentCombat = startCombat({
    deck: next.deck,
    enemy,
    seed: `${next.seed}:room:${next.roomIndex}`,
    relics: next.relics
  });
  return next;
}
function resolveCombat(run, combat) {
  if (!combat) {
    return run;
  }
  const room = getCurrentRoom(run);
  const next = cloneRun(run);
  next.deck = getRemainingDeck(combat);
  next.currentCombat = null;
  if (combat.status === "won") {
    next.chips += combat.enemy.rewardChips;
    next.totalChipsEarned += combat.enemy.rewardChips;
    next.events.push({
      type: "combat-won",
      enemyId: combat.enemy.id,
      rewardChips: combat.enemy.rewardChips
    });
    if (room.type === "boss") {
      next.status = "won";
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
  if (run.currentCombat) {
    throw new Error("Finish the combat before advancing");
  }
  if (run.pendingReward) {
    throw new Error("Claim or skip the reward first");
  }
  return advanceAfterRoom(run);
}
function getRunSummary(run) {
  return {
    status: run.status,
    chips: run.chips,
    totalChipsEarned: run.totalChipsEarned,
    deckSize: run.deck.length,
    relics: run.relics.length,
    roomIndex: run.roomIndex,
    roomName: getCurrentRoom(run).name
  };
}

// src/version.ts
var ENGINE_VERSION = "0.4.0";

// src/replay.ts
function applyAction(run, action) {
  switch (action.type) {
    case "enter":
      return startRoom(run);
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
    case "claim":
      return claimReward(run, action.rewardId);
    case "skip":
      return skipReward(run);
    case "advance":
      return advanceRoom(run);
  }
}
function scoreRun(run) {
  const roomsCleared = run.status === "won" ? run.rooms.length : run.roomIndex;
  const score = run.totalChipsEarned + run.deck.length * 5 + roomsCleared * 10 + (run.status === "won" ? 100 : 0) + run.relics.length * 8;
  return {
    score,
    status: run.status,
    totalChipsEarned: run.totalChipsEarned,
    deckSize: run.deck.length,
    roomsCleared,
    relics: run.relics.length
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
  ENEMIES,
  ENGINE_VERSION,
  HAND_RANK_ORDER,
  HAND_SIZE,
  RANKS,
  RELIC_POOL,
  SUITS,
  SUIT_SYMBOLS,
  advanceRoom,
  buyShopItem,
  cardChips,
  claimReward,
  createActOneRooms,
  createRng,
  createRun,
  createStandardDeck,
  createStarterDeck,
  discardCards,
  discardRunCards,
  evaluateHand,
  generateRewards,
  generateShop,
  getCurrentRoom,
  getEnemy,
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