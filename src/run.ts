import { createStarterDeck } from "./cards.js";
import {
  double,
  getRemainingDeck,
  hit,
  mulligan,
  nextRound,
  retreatCombat,
  stand,
  startCombat,
} from "./combat.js";
import type { CombatState, CreateRunOptions, Enemy, Room, RunState } from "./types.js";
import { ENEMIES } from "./content/enemies.js";
import { createActMap } from "./content/rooms.js";
import { advanceAfterRoom, cloneRun } from "./run-utils.js";
import { generateRewards, generateShop } from "./shop.js";

function normalizeRooms(rooms: readonly Room[]): Room[] {
  if (rooms.length === 0) {
    throw new Error("A run requires at least one room");
  }

  const nextRooms = rooms.map((room, index) => ({
    ...room,
    next: room.next ? [...room.next] : rooms[index + 1] ? [rooms[index + 1]!.id] : [],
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

export function createRun(options: CreateRunOptions): RunState {
  const rooms = options.rooms ? normalizeRooms(options.rooms) : createActMap(options.seed);

  return {
    seed: options.seed,
    deck: [...(options.deck ?? createStarterDeck())],
    relics: [...(options.relics ?? [])],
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

export function getNextRoomIds(run: RunState): string[] {
  return [...(getCurrentRoom(run).next ?? [])];
}

export function getNextRooms(run: RunState): Room[] {
  const ids = getNextRoomIds(run);
  return ids.map((id) => {
    const room = run.rooms.find((candidate) => candidate.id === id);
    if (!room) {
      throw new Error(`Unknown room: ${id}`);
    }
    return room;
  });
}

export function startRoom(
  run: RunState,
  enemies: Readonly<Record<string, Enemy>> = ENEMIES,
): RunState {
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
      itemIds: next.shop.map((item) => item.id),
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
      outcome: null,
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
    stake: 4 + next.act,
  });

  return next;
}

function markCleared(run: RunState, roomId: string): void {
  if (!run.clearedRoomIds.includes(roomId)) {
    run.clearedRoomIds.push(roomId);
  }
}

function startNextAct(run: RunState, clearedRoomId: string): RunState {
  const next = cloneRun(run);
  markCleared(next, clearedRoomId);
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

function resolveCombat(run: RunState, combat: RunState["currentCombat"]): RunState {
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
      rewardChips: reward,
    });

    if (room.type === "boss") {
      if (next.endless) {
        return startNextAct(next, room.id);
      }
      next.status = "won";
      markCleared(next, room.id);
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

function applyCombatAction(run: RunState, action: (combat: CombatState) => CombatState): RunState {
  if (!run.currentCombat) {
    throw new Error("No combat in progress");
  }

  const next = cloneRun(run);
  next.currentCombat = action(next.currentCombat!);
  return next.currentCombat.status === "active" ? next : resolveCombat(next, next.currentCombat);
}

export function hitRun(run: RunState): RunState {
  return applyCombatAction(run, hit);
}

export function standRun(run: RunState): RunState {
  return applyCombatAction(run, stand);
}

export function doubleRun(run: RunState): RunState {
  return applyCombatAction(run, double);
}

export function mulliganRun(run: RunState): RunState {
  return applyCombatAction(run, mulligan);
}

export function nextRoundRun(run: RunState): RunState {
  return applyCombatAction(run, nextRound);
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

export function chooseRoom(run: RunState, roomId: string): RunState {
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

export interface RunSummary {
  status: RunState["status"];
  chips: number;
  totalChipsEarned: number;
  deckSize: number;
  relics: number;
  roomIndex: number;
  roomName: string;
  roomsCleared: number;
  act: number;
  armor: number;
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
    roomsCleared: run.clearedRoomIds.length,
    act: run.act,
    armor: run.armor,
  };
}
