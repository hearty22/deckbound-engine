import { createStarterDeck } from "./cards.js";
import { discardCards, getRemainingDeck, playHand, retreatCombat, startCombat } from "./combat.js";
import { ENEMIES } from "./content/enemies.js";
import { createActOneRooms } from "./content/rooms.js";
import { advanceAfterRoom, cloneRun } from "./run-utils.js";
import { generateRewards, generateShop } from "./shop.js";
import type { CreateRunOptions, Enemy, Room, RunState } from "./types.js";

export function createRun(options: CreateRunOptions): RunState {
  const rooms = options.rooms ? [...options.rooms] : createActOneRooms();
  if (rooms.length === 0) {
    throw new Error("A run requires at least one room");
  }

  return {
    seed: options.seed,
    deck: [...(options.deck ?? createStarterDeck())],
    relics: [...(options.relics ?? [])],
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
    events: [{ type: "run-started", seed: options.seed }],
  };
}

export function getCurrentRoom(run: RunState): Room {
  const room = run.rooms[run.roomIndex];
  if (!room) {
    throw new Error("The run has no current room");
  }
  return room;
}

export function startRoom(
  run: RunState,
  enemies: Readonly<Record<string, Enemy>> = ENEMIES,
): RunState {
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
      itemIds: next.shop.map((item) => item.id),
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
    relics: next.relics,
  });

  return next;
}

function resolveCombat(run: RunState, combat: RunState["currentCombat"]): RunState {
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
      rewardChips: combat.enemy.rewardChips,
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

export function playRunHand(run: RunState, cardIds: readonly string[]): RunState {
  if (!run.currentCombat) {
    throw new Error("No combat in progress");
  }

  const next = cloneRun(run);
  next.currentCombat = playHand(next.currentCombat!, cardIds);
  return next.currentCombat.status === "active" ? next : resolveCombat(next, next.currentCombat);
}

export function discardRunCards(run: RunState, cardIds: readonly string[]): RunState {
  if (!run.currentCombat) {
    throw new Error("No combat in progress");
  }

  const next = cloneRun(run);
  next.currentCombat = discardCards(next.currentCombat!, cardIds);
  return next;
}

export function retreatRun(run: RunState): RunState {
  if (!run.currentCombat) {
    throw new Error("No combat in progress");
  }

  const next = cloneRun(run);
  next.currentCombat = retreatCombat(next.currentCombat!);
  return resolveCombat(next, next.currentCombat);
}

export function advanceRoom(run: RunState): RunState {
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

export interface RunSummary {
  status: RunState["status"];
  chips: number;
  totalChipsEarned: number;
  deckSize: number;
  relics: number;
  roomIndex: number;
  roomName: string;
}

export function getRunSummary(run: RunState): RunSummary {
  return {
    status: run.status,
    chips: run.chips,
    totalChipsEarned: run.totalChipsEarned,
    deckSize: run.deck.length,
    relics: run.relics.length,
    roomIndex: run.roomIndex,
    roomName: getCurrentRoom(run).name,
  };
}
