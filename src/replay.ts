import { chooseEventOption } from "./events.js";
import {
  advanceRoom,
  chooseRoom,
  createRun,
  doubleRun,
  hitRun,
  mulliganRun,
  nextRoundRun,
  retreatRun,
  standRun,
  startRoom,
} from "./run.js";
import { buyShopItem, claimReward, skipReward, useRest } from "./shop.js";
import type { RunAction, RunLog, RunScore, RunState } from "./types.js";
import { ENGINE_VERSION } from "./version.js";

function applyAction(run: RunState, action: RunAction): RunState {
  switch (action.type) {
    case "enter":
      return startRoom(run);
    case "choose":
      return chooseRoom(run, action.roomId);
    case "hit":
      return hitRun(run);
    case "stand":
      return standRun(run);
    case "double":
      return doubleRun(run);
    case "mulligan":
      return mulliganRun(run);
    case "deal":
      return nextRoundRun(run);
    case "retreat":
      return retreatRun(run);
    case "buy":
      return buyShopItem(run, action.itemId);
    case "rest":
      return useRest(run);
    case "event":
      return chooseEventOption(run, action.optionId);
    case "claim":
      return claimReward(run, action.rewardId);
    case "skip":
      return skipReward(run);
    case "advance":
      return advanceRoom(run);
  }
}

export function scoreRun(run: RunState): RunScore {
  const roomsCleared = run.clearedRoomIds.length;
  const score =
    run.totalChipsEarned +
    run.deck.length * 5 +
    roomsCleared * 10 +
    run.act * 100 +
    (run.status === "won" ? 100 : 0) +
    run.relics.length * 8;

  return {
    score,
    status: run.status,
    totalChipsEarned: run.totalChipsEarned,
    deckSize: run.deck.length,
    roomsCleared,
    relics: run.relics.length,
    act: run.act,
  };
}

/**
 * Replays a complete run log with the same deterministic engine.
 * The API uses this to validate submitted scores.
 */
export function replayRun(log: RunLog): RunScore {
  if (log.version !== 1) {
    throw new Error(`Unsupported run log version: ${log.version}`);
  }
  if (log.engineVersion !== ENGINE_VERSION) {
    throw new Error(
      `Engine version mismatch: expected ${ENGINE_VERSION}, received ${log.engineVersion}`,
    );
  }

  let run = createRun({ seed: log.seed });
  for (const action of log.actions) {
    run = applyAction(run, action);
  }
  return scoreRun(run);
}
