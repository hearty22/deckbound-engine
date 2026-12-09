import { describe, expect, it } from "vitest";

import { handValue } from "../src/blackjack.js";
import { createStarterDeck } from "../src/cards.js";
import {
  double,
  getRemainingDeck,
  hit,
  mulligan,
  nextRound,
  retreatCombat,
  stand,
  startCombat,
} from "../src/combat.js";
import type { Card, CombatState, Enemy, Rank, Suit } from "../src/types.js";

const SUIT_CODES = {
  H: "hearts",
  D: "diamonds",
  C: "clubs",
  S: "spades",
} as const;

type SuitCode = keyof typeof SUIT_CODES;

function card(code: string): Card {
  const suit = SUIT_CODES[code[0] as SuitCode] as Suit | undefined;
  const rank = code.slice(1) as Rank | undefined;
  if (!suit || !rank) {
    throw new Error(`Invalid card code: ${code}`);
  }
  return { id: `${suit}-${rank}-${Math.random()}`, suit, rank };
}

function hand(...codes: string[]): Card[] {
  return codes.map(card);
}

function enemy(overrides: Partial<Enemy> = {}): Enemy {
  return {
    id: "test-enemy",
    name: "Test Enemy",
    maxHp: 9999,
    attack: 1,
    weakSuit: "spades",
    rewardChips: 10,
    ...overrides,
  };
}

function base(): CombatState {
  return startCombat({
    deck: createStarterDeck(),
    enemy: enemy(),
    seed: "combat-1",
  });
}

/** Places known cards on the table to test resolution without relying on the shuffle. */
function staged(
  playerCodes: string[],
  upcard: string,
  hole: string,
  overrides: Partial<CombatState> = {},
): CombatState {
  return {
    ...base(),
    hand: hand(...playerCodes),
    dealerHand: [card(upcard)],
    dealerHole: card(hole),
    roundPhase: "player",
    ...overrides,
  };
}

/** Puts a card on top of the player shoe (the next one drawn). */
function stackedDeck(state: CombatState, code: string): CombatState {
  return { ...state, drawPile: [...state.drawPile, card(code)] };
}

describe("startCombat", () => {
  it("deals two cards, a dealer upcard and a hole card", () => {
    const state = base();

    expect(state.hand).toHaveLength(2);
    expect(state.dealerHand).toHaveLength(1);
    expect(state.dealerHole).not.toBeNull();
    expect(state.roundsLeft).toBe(6);
    expect(state.mulligansLeft).toBe(2);
    expect(state.bet).toBe(1);
    expect(state.stake).toBe(3);
    expect(state.status).toBe("active");
  });

  it("is deterministic for the same seed", () => {
    const first = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "combat-1" });
    const second = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "combat-1" });

    expect(first.hand.map((item) => item.id)).toEqual(second.hand.map((item) => item.id));
    expect(first.dealerHand.map((item) => item.id)).toEqual(
      second.dealerHand.map((item) => item.id),
    );
  });

  it("changes the hand with a different seed", () => {
    const first = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "combat-1" });
    const second = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "combat-2" });

    expect(first.hand.map((item) => item.id)).not.toEqual(second.hand.map((item) => item.id));
  });

  it("rejects invalid setups", () => {
    expect(() => startCombat({ deck: [], enemy: enemy(), seed: "x" })).toThrow("at least one card");
    expect(() =>
      startCombat({ deck: createStarterDeck(), enemy: enemy({ maxHp: 0 }), seed: "x" }),
    ).toThrow("maxHp");
    expect(() =>
      startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "x", rounds: 0 }),
    ).toThrow("rounds");
  });
});

describe("hit", () => {
  it("draws a card without resolving the round", () => {
    const state = base();
    const next = hit(state);

    expect(next.hand).toHaveLength(3);
    expect(next.roundsLeft).toBe(state.roundsLeft);
    expect(next.events.some((event) => event.type === "card-hit")).toBe(true);
    expect(next.events.some((event) => event.type === "round-won")).toBe(false);
  });

  it("busts and lets the dealer attack", () => {
    const state = stackedDeck(staged(["HK", "D6"], "S10", "C7"), "S10");
    const next = hit(state);

    expect(next.lastRound?.outcome).toBe("lost");
    expect(next.lastRound?.playerTotal).toBe(26);
    expect(next.events.some((event) => event.type === "player-busted")).toBe(true);
    expect(next.events.some((event) => event.type === "enemy-attacked")).toBe(true);
    expect(next.deck).toHaveLength(23);
  });
});

describe("resolveRound", () => {
  it("wins when the final hand beats the dealer", () => {
    const state = staged(["HK", "DQ"], "S10", "C7");
    const next = stand(state);

    expect(next.lastRound?.outcome).toBe("won");
    expect(next.lastRound?.score?.damage).toBe(60);
    expect(next.enemyHp).toBe(state.enemyHp - 60);
    expect(next.events.some((event) => event.type === "enemy-attacked")).toBe(false);
    expect(next.events.some((event) => event.type === "dealer-revealed")).toBe(true);
  });

  it("pushes without damage or attack", () => {
    const state = staged(["HK", "D7"], "S10", "C7");
    const next = stand(state);

    expect(next.lastRound?.outcome).toBe("pushed");
    expect(next.enemyHp).toBe(state.enemyHp);
    expect(next.events.some((event) => event.type === "round-pushed")).toBe(true);
    expect(next.events.some((event) => event.type === "enemy-attacked")).toBe(false);
  });

  it("loses when the dealer is closer to twenty-one", () => {
    const state = staged(["HK", "D6"], "S10", "C7");
    const next = stand(state);

    expect(next.lastRound?.outcome).toBe("lost");
    expect(next.enemyHp).toBe(state.enemyHp);
    expect(next.events.some((event) => event.type === "enemy-attacked")).toBe(true);
  });

  it("wins when the dealer busts", () => {
    const state: CombatState = {
      ...staged(["HK", "D8"], "S10", "C6"),
      dealerShoe: [card("D10")],
    };
    const next = stand(state);

    expect(next.events.some((event) => event.type === "dealer-busted")).toBe(true);
    expect(next.lastRound?.outcome).toBe("won");
  });

  it("applies a random critical multiplier to a natural blackjack", () => {
    const state = staged(["HA", "DK"], "S10", "C7");
    const next = stand(state);
    const event = next.events.find((item) => item.type === "round-won");

    expect(event?.type).toBe("round-won");
    if (event?.type === "round-won") {
      expect(event.critical).toBe(true);
      expect(event.score.critMultiplier).toBeGreaterThanOrEqual(1.5);
      expect(event.score.critMultiplier).toBeLessThanOrEqual(3);
      expect(event.score.damage).toBeGreaterThan(63);
    }
  });

  it("absorbs damage with enemy armor", () => {
    const state = { ...staged(["HK", "DQ"], "S10", "C7"), enemyArmor: 50 };
    const next = stand(state);

    expect(next.enemyArmor).toBe(0);
    expect(next.enemyHp).toBe(state.enemyHp - 10);
  });

  it("ends combat when the enemy dies", () => {
    const state = staged(["HK", "DQ"], "S10", "C7", { enemyHp: 30 });
    const next = stand(state);

    expect(next.status).toBe("won");
    expect(next.enemyHp).toBe(0);
    expect(next.events.some((event) => event.type === "combat-won")).toBe(true);
  });

  it("retreats when the rounds run out", () => {
    const state = staged(["HK", "DQ"], "S10", "C7", { roundsLeft: 1 });
    const next = stand(state);

    expect(next.status).toBe("retreated");
    expect(next.events.some((event) => event.type === "combat-retreated")).toBe(true);
  });

  it("loses when an attack empties the deck", () => {
    const state: CombatState = {
      ...staged(["HK", "D6"], "S10", "C7"),
      deck: [],
      drawPile: [],
      discardPile: [],
      enemy: enemy({ attack: 9 }),
    };
    const next = stand(state);

    expect(next.deck).toHaveLength(0);
    expect(next.status).toBe("lost");
    expect(next.events.some((event) => event.type === "combat-lost")).toBe(true);
  });
});

describe("double", () => {
  it("doubles the bet, draws one card and stands", () => {
    const state = stackedDeck(staged(["H5", "D6"], "S10", "C7"), "HK");
    const next = double(state);

    expect(next.lastRound?.outcome).toBe("won");
    expect(next.lastRound?.score?.mult).toBe(6);
    expect(next.lastRound?.score?.damage).toBe(126);
    expect(handValue(state.hand).total).toBe(11);
  });

  it("rejects doubling after a hit", () => {
    const state = stackedDeck(base(), "HK");
    const afterHit = hit(state);

    expect(() => double(afterHit)).toThrow("first two cards");
  });
});

describe("mulligan", () => {
  it("swaps the first two cards without resolving the round", () => {
    const state = base();
    const next = mulligan(state);

    expect(next.mulligansLeft).toBe(state.mulligansLeft - 1);
    expect(next.hand).toHaveLength(2);
    expect(next.events.some((event) => event.type === "cards-mulliganed")).toBe(true);
    expect(next.status).toBe("active");
  });

  it("rejects a second mulligan after hitting", () => {
    const state = stackedDeck(base(), "HK");
    const afterHit = hit(state);

    expect(() => mulligan(afterHit)).toThrow("first two cards");
  });
});

describe("deck integrity", () => {
  it("keeps the remaining deck consistent after several rounds", () => {
    let state = withEnemy(base(), enemy({ attack: 2 }));
    for (let round = 0; round < 3; round += 1) {
      state = stand(state);
      if (state.roundPhase === "resolved") {
        state = nextRound(state);
      }
    }

    const remaining = getRemainingDeck(state)
      .map((item) => item.id)
      .sort();
    expect(remaining).toEqual(state.deck.map((item) => item.id).sort());
  });

  it("deals a new round only when asked", () => {
    const state = staged(["HK", "DQ"], "S10", "C7");
    const resolved = stand(state);

    expect(resolved.roundPhase).toBe("resolved");
    expect(resolved.hand).toHaveLength(2);
    expect(() => stand(resolved)).toThrow("already resolved");

    const next = nextRound(resolved);
    expect(next.roundPhase).toBe("player");
    expect(next.hand).toHaveLength(2);
    expect(next.bet).toBe(1);
    expect(next.turn).toBe(resolved.turn + 1);
  });

  it("retreat keeps the remaining deck", () => {
    const state = base();
    const next = retreatCombat(state);

    expect(next.status).toBe("retreated");
    expect(getRemainingDeck(next)).toHaveLength(next.deck.length);
  });
});

function withEnemy(state: CombatState, nextEnemy: Enemy): CombatState {
  return { ...state, enemy: nextEnemy };
}
