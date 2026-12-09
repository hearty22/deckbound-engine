import { createStandardDeck, rankValue } from "./cards.js";
import { RELIC_POOL, relicPrice } from "./content/relics.js";
import { createRng, type Rng } from "./rng.js";
import { advanceAfterRoom, cloneRun } from "./run-utils.js";
import {
  SUIT_SYMBOLS,
  type Card,
  type Relic,
  type Reward,
  type RunState,
  type ShopItem,
} from "./types.js";

function pickCard(rng: Rng, source: string): Card {
  const base = createStandardDeck()[rng.int(52)]!;
  const bonusChips = rng.int(4);
  return {
    ...base,
    id: `${base.id}-${source}`,
    ...(bonusChips > 0 ? { bonusChips } : {}),
  };
}

function cardName(card: Card): string {
  return `${card.rank}${SUIT_SYMBOLS[card.suit]}${card.bonusChips ? ` +${card.bonusChips}` : ""}`;
}

function cardPrice(card: Card): number {
  return 6 + Math.floor(rankValue(card.rank) / 4) + (card.bonusChips ?? 0) * 3;
}

function relicDescription(relic: Relic): string {
  const parts: string[] = [];
  if (relic.chips) {
    parts.push(`+${relic.chips} chips`);
  }
  if (relic.mult) {
    parts.push(`+${relic.mult} mult`);
  }
  return parts.join(" · ");
}

function roomKey(run: RunState): string {
  return run.rooms[run.roomIndex]?.id ?? String(run.roomIndex);
}

function createHealCards(run: RunState, amount: number, source: string): Card[] {
  const rng = createRng(`${run.seed}:${source}`);
  return Array.from({ length: amount }, (_, index) => {
    const base = createStandardDeck()[rng.int(52)]!;
    return { ...base, id: `${base.id}-${source}-${index}` };
  });
}

export function generateShop(run: RunState): ShopItem[] {
  const key = roomKey(run);
  const rng = createRng(`${run.seed}:shop:${key}`);
  const items: ShopItem[] = [];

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
      card,
    });
  }

  const availableRelics = RELIC_POOL.filter(
    (relic) => !run.relics.some((owned) => owned.id === relic.id),
  );
  if (availableRelics.length > 0) {
    const relic = availableRelics[rng.int(availableRelics.length)]!;
    items.push({
      id: `shop-${key}-relic`,
      kind: "relic",
      name: relic.name,
      description: relicDescription(relic),
      price: relicPrice(relic),
      sold: false,
      relic,
    });
  }

  items.push({
    id: `shop-${key}-heal`,
    kind: "heal",
    name: "Vendaje",
    description: "Agrega 3 cartas a tu mazo.",
    price: 8,
    sold: false,
    healAmount: 3,
  });

  return items;
}

export function generateRewards(run: RunState): Reward[] {
  const key = roomKey(run);
  const rng = createRng(`${run.seed}:reward:${key}`);
  return Array.from({ length: 3 }, (_, index) => {
    const source = `reward-${key}-${index}`;
    return { id: source, card: pickCard(rng, source) };
  });
}

export function buyShopItem(run: RunState, itemId: string): RunState {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (!run.shop) {
    throw new Error("No shop is open");
  }

  const next = cloneRun(run);
  const item = next.shop!.find((entry) => entry.id === itemId);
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

export function claimReward(run: RunState, rewardId: string): RunState {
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

export function skipReward(run: RunState): RunState {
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

export function useRest(run: RunState): RunState {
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
