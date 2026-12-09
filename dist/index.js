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
  if (cards.length !== 5) {
    throw new Error("evaluateHand requires exactly five cards");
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
  const firstSuit = cards[0].suit;
  const isFlush = cards.every((card) => card.suit === firstSuit);
  const values = cards.map((card) => rankValue(card.rank)).sort((left, right) => left - right);
  const uniqueValues = [...new Set(values)];
  const isWheel = uniqueValues.length === 5 && uniqueValues.join(",") === "2,3,4,5,14";
  const isStraight = uniqueValues.length === 5 && (values[4] - values[0] === 4 || isWheel);
  let rank;
  let scoringCards;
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
export {
  HAND_RANK_ORDER,
  RANKS,
  SUITS,
  SUIT_SYMBOLS,
  cardChips,
  createRng,
  createStandardDeck,
  evaluateHand,
  handRankValue,
  hashSeed,
  rankValue,
  scoreHand
};
//# sourceMappingURL=index.js.map