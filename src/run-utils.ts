import type { RunState } from "./types.js";

export function cloneRun(run: RunState): RunState {
  return {
    ...run,
    deck: [...run.deck],
    relics: [...run.relics],
    rooms: [...run.rooms],
    events: [...run.events],
    shop: run.shop ? run.shop.map((item) => ({ ...item })) : null,
    pendingReward: run.pendingReward ? run.pendingReward.map((reward) => ({ ...reward })) : null,
  };
}

export function advanceAfterRoom(run: RunState): RunState {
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
