import { createStarterDeck } from "./cards.js";
import { discardCards, getRemainingDeck, playHand, retreatCombat, startCombat } from "./combat.js";
import { ENEMIES } from "./content/enemies.js";
import { createActOneRooms } from "./content/rooms.js";
import type { CreateRunOptions, Enemy, Room, RunState } from "./types.js";

function cloneRun(run: RunState): RunState {
  return {
    ...run,
    deck: [...run.deck],
    relics: [...run.relics],
    rooms: [...run.rooms],
    events: [...run.events],
  };
}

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
    roomIndex: 0,
    rooms,
    currentCombat: null,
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

  const room = getCurrentRoom(run);
  const next = cloneRun(run);
  next.events.push({ type: "room-entered", roomId: room.id, roomName: room.name });

  if (room.type === "combat" || room.type === "elite" || room.type === "boss") {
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
  }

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
    next.events.push({
      type: "combat-won",
      enemyId: combat.enemy.id,
      rewardChips: combat.enemy.rewardChips,
    });
    if (room.type === "boss") {
      next.status = "won";
      next.events.push({ type: "run-won" });
    } else {
      next.roomIndex += 1;
    }
  } else if (combat.status === "retreated") {
    next.events.push({ type: "combat-retreated", enemyId: combat.enemy.id });
    if (room.type === "boss") {
      next.status = "lost";
      next.events.push({ type: "run-lost" });
    } else {
      next.roomIndex += 1;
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
  if (run.roomIndex >= run.rooms.length - 1) {
    throw new Error("No more rooms to advance");
  }

  const next = cloneRun(run);
  next.roomIndex += 1;
  return next;
}

export interface RunSummary {
  status: RunState["status"];
  chips: number;
  deckSize: number;
  relics: number;
  roomIndex: number;
  roomName: string;
}

export function getRunSummary(run: RunState): RunSummary {
  return {
    status: run.status,
    chips: run.chips,
    deckSize: run.deck.length,
    relics: run.relics.length,
    roomIndex: run.roomIndex,
    roomName: getCurrentRoom(run).name,
  };
}
