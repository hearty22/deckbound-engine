import { describe, expect, it } from "vitest";

import { createStarterDeck } from "../src/cards.js";
import { advanceRoom, createRun, startRoom } from "../src/run.js";
import { buyShopItem, generateRewards, generateShop, useRest } from "../src/shop.js";
import type { Room } from "../src/types.js";

function shopRooms(): Room[] {
  return [
    { id: "shop", type: "shop", name: "Shop" },
    { id: "boss", type: "boss", name: "Boss", enemyId: "weak" },
  ];
}

function restRooms(): Room[] {
  return [
    { id: "rest", type: "rest", name: "Rest" },
    { id: "boss", type: "boss", name: "Boss", enemyId: "weak" },
  ];
}

describe("generateShop", () => {
  it("creates a deterministic shop with cards, a relic and a heal", () => {
    const run = createRun({ seed: "shop-seed", rooms: shopRooms(), deck: createStarterDeck() });
    const first = generateShop(run);
    const second = generateShop(run);

    expect(first).toHaveLength(4);
    expect(first.filter((item) => item.kind === "card")).toHaveLength(2);
    expect(first.filter((item) => item.kind === "relic")).toHaveLength(1);
    expect(first.filter((item) => item.kind === "heal")).toHaveLength(1);
    expect(first.map((item) => [item.id, item.kind, item.price])).toEqual(
      second.map((item) => [item.id, item.kind, item.price]),
    );
  });

  it("starts a shop without a combat", () => {
    const run = createRun({ seed: "shop-seed", rooms: shopRooms(), deck: createStarterDeck() });
    const next = startRoom(run);

    expect(next.currentCombat).toBeNull();
    expect(next.roomEntered).toBe(true);
    expect(next.shop).not.toBeNull();
    expect(next.events.some((event) => event.type === "shop-entered")).toBe(true);
  });
});

describe("buyShopItem", () => {
  it("rejects purchases without enough chips", () => {
    const run = createRun({ seed: "shop-seed", rooms: shopRooms(), deck: createStarterDeck() });
    const shopRun = startRoom(run);
    const item = shopRun.shop!.find((entry) => entry.kind === "card")!;

    expect(() => buyShopItem(shopRun, item.id)).toThrow("Not enough chips");
  });

  it("buys a card, a relic and a heal", () => {
    const base = createRun({ seed: "shop-seed", rooms: shopRooms(), deck: createStarterDeck() });
    const rich = { ...base, chips: 100 };
    const shopRun = startRoom(rich);

    const cardItem = shopRun.shop!.find((entry) => entry.kind === "card")!;
    const afterCard = buyShopItem(shopRun, cardItem.id);
    expect(afterCard.chips).toBe(100 - cardItem.price);
    expect(afterCard.deck).toHaveLength(25);
    expect(afterCard.shop?.find((entry) => entry.id === cardItem.id)?.sold).toBe(true);
    expect(() => buyShopItem(afterCard, cardItem.id)).toThrow("sold");

    const relicItem = afterCard.shop!.find((entry) => entry.kind === "relic")!;
    const afterRelic = buyShopItem(afterCard, relicItem.id);
    expect(afterRelic.relics.some((relic) => relic.id === relicItem.relic?.id)).toBe(true);

    const healItem = afterRelic.shop!.find((entry) => entry.kind === "heal")!;
    const afterHeal = buyShopItem(afterRelic, healItem.id);
    expect(afterHeal.deck).toHaveLength(afterRelic.deck.length + 3);
    expect(afterHeal.events.some((event) => event.type === "item-bought")).toBe(true);
  });
});

describe("generateRewards", () => {
  it("creates three deterministic card rewards", () => {
    const run = createRun({ seed: "reward-seed", rooms: shopRooms(), deck: createStarterDeck() });
    const first = generateRewards(run);
    const second = generateRewards(run);

    expect(first).toHaveLength(3);
    expect(first.map((reward) => reward.card.id)).toEqual(second.map((reward) => reward.card.id));
  });
});

describe("useRest", () => {
  it("heals three cards once", () => {
    const run = createRun({ seed: "rest-seed", rooms: restRooms(), deck: createStarterDeck() });
    const entered = startRoom(run);
    const next = useRest(entered);

    expect(next.deck).toHaveLength(27);
    expect(next.restUsed).toBe(true);
    expect(next.events.some((event) => event.type === "rest-used")).toBe(true);
    expect(() => useRest(next)).toThrow("already used");
  });

  it("advances to the next room and resets the rest flag", () => {
    const run = createRun({ seed: "rest-seed", rooms: restRooms(), deck: createStarterDeck() });
    const next = advanceRoom(useRest(startRoom(run)));

    expect(next.roomIndex).toBe(1);
    expect(next.restUsed).toBe(false);
  });
});
