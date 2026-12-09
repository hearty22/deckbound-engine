import type { RunState } from "./types.js";

export function cloneRun(run: RunState): RunState {
  return {
    ...run,
    deck: [...run.deck],
    relics: [...run.relics],
    rooms: run.rooms.map((room) => ({ ...room, next: room.next ? [...room.next] : undefined })),
    visitedRoomIds: [...run.visitedRoomIds],
    clearedRoomIds: [...run.clearedRoomIds],
    events: [...run.events],
    currentEvent: run.currentEvent
      ? {
          ...run.currentEvent,
          outcome: run.currentEvent.outcome
            ? { ...run.currentEvent.outcome, effects: [...run.currentEvent.outcome.effects] }
            : null,
        }
      : null,
    shop: run.shop ? run.shop.map((item) => ({ ...item })) : null,
    pendingReward: run.pendingReward ? run.pendingReward.map((reward) => ({ ...reward })) : null,
  };
}

function markCleared(run: RunState, roomId: string): void {
  if (!run.clearedRoomIds.includes(roomId)) {
    run.clearedRoomIds.push(roomId);
  }
}

/**
 * Completes the current room and either moves to its only exit or opens a
 * room choice when the map branches.
 */
export function advanceAfterRoom(run: RunState): RunState {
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
