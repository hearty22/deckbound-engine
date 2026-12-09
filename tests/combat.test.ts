import { describe, expect, it } from "vitest";

import { createStarterDeck } from "../src/cards.js";
import {
  HAND_SIZE,
  discardCards,
  getRemainingDeck,
  playHand,
  retreatCombat,
  startCombat,
} from "../src/combat.js";
import type { CombatState, Enemy } from "../src/types.js";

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

function handIds(state: CombatState): string[] {
  return state.hand.map((card) => card.id);
}

function totalCards(state: CombatState): number {
  return state.drawPile.length + state.hand.length + state.discardPile.length;
}

describe("startCombat", () => {
  it("deals five cards and is deterministic for the same seed", () => {
    const first = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "combat-1" });
    const second = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "combat-1" });

    expect(first.hand).toHaveLength(HAND_SIZE);
    expect(first.hand.map((card) => card.id)).toEqual(second.hand.map((card) => card.id));
    expect(first.drawPile.map((card) => card.id)).toEqual(second.drawPile.map((card) => card.id));
    expect(totalCards(first)).toBe(first.deck.length);
  });

  it("changes the hand with a different seed", () => {
    const first = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "combat-1" });
    const second = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "combat-2" });

    expect(first.hand.map((card) => card.id)).not.toEqual(second.hand.map((card) => card.id));
  });
});

describe("playHand", () => {
  it("damages the enemy and triggers an attack", () => {
    const state = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "attack" });
    const next = playHand(state, handIds(state));

    expect(next.enemyHp).toBeLessThan(state.enemyHp);
    expect(next.deck).toHaveLength(state.deck.length - 1);
    expect(next.hand).toHaveLength(HAND_SIZE);
    expect(totalCards(next)).toBe(next.deck.length);
    expect(next.events.some((event) => event.type === "enemy-attacked")).toBe(true);
  });

  it("wins without attacking when the enemy dies", () => {
    const state = startCombat({
      deck: createStarterDeck(),
      enemy: enemy({ maxHp: 1 }),
      seed: "win",
    });
    const next = playHand(state, handIds(state));

    expect(next.status).toBe("won");
    expect(next.events.some((event) => event.type === "enemy-attacked")).toBe(false);
    expect(next.events.some((event) => event.type === "combat-won")).toBe(true);
    expect(next.deck).toHaveLength(state.deck.length);
  });

  it("loses when an attack empties the deck", () => {
    const state = startCombat({
      deck: createStarterDeck(),
      enemy: enemy({ attack: 99 }),
      seed: "loss",
    });
    const next = playHand(state, handIds(state));

    expect(next.status).toBe("lost");
    expect(next.deck).toHaveLength(0);
    expect(next.events.some((event) => event.type === "combat-lost")).toBe(true);
  });

  it("retreats after the last hand if the deck survives", () => {
    let state = startCombat({
      deck: createStarterDeck(),
      enemy: enemy({ attack: 1 }),
      seed: "retreat",
      hands: 3,
    });

    state = playHand(state, handIds(state));
    state = playHand(state, handIds(state));
    state = playHand(state, handIds(state));

    expect(state.status).toBe("retreated");
    expect(state.deck).toHaveLength(21);
    expect(state.events.some((event) => event.type === "combat-retreated")).toBe(true);
  });

  it("accepts fewer than five cards", () => {
    const state = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "partial" });
    const next = playHand(state, handIds(state).slice(0, 2));

    expect(next.enemyHp).toBeLessThan(state.enemyHp);
    expect(next.events.some((event) => event.type === "hand-played")).toBe(true);
  });

  it("keeps the remaining deck consistent", () => {
    let state = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "consistent" });
    state = playHand(state, handIds(state));
    state = playHand(state, handIds(state));

    expect(
      getRemainingDeck(state)
        .map((card) => card.id)
        .sort(),
    ).toEqual(state.deck.map((card) => card.id).sort());
  });

  it("rejects invalid plays", () => {
    const state = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "invalid" });

    expect(() => playHand(state, [])).toThrow("between one and five");
    expect(() => playHand(state, ["missing"])).toThrow("not in hand");
    expect(() => playHand(state, [handIds(state)[0]!, handIds(state)[0]!])).toThrow("unique");
  });
});

describe("discardCards", () => {
  it("swaps cards without damaging the enemy or triggering an attack", () => {
    const state = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "discard" });
    const next = discardCards(state, handIds(state).slice(0, 2));

    expect(next.enemyHp).toBe(state.enemyHp);
    expect(next.deck).toHaveLength(state.deck.length);
    expect(next.discardsLeft).toBe(state.discardsLeft - 1);
    expect(next.hand).toHaveLength(HAND_SIZE);
    expect(next.events.some((event) => event.type === "cards-discarded")).toBe(true);
    expect(next.events.some((event) => event.type === "enemy-attacked")).toBe(false);
  });
});

describe("retreatCombat", () => {
  it("ends the combat and keeps the remaining deck", () => {
    const state = startCombat({ deck: createStarterDeck(), enemy: enemy(), seed: "retreat-now" });
    const next = retreatCombat(state);

    expect(next.status).toBe("retreated");
    expect(getRemainingDeck(next)).toHaveLength(next.deck.length);
    expect(next.events.some((event) => event.type === "combat-retreated")).toBe(true);
  });
});
