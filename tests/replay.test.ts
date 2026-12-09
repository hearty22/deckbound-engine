import { describe, expect, it } from "vitest";

import { handValue } from "../src/blackjack.js";
import { chooseEventOption } from "../src/events.js";
import {
  advanceRoom,
  chooseRoom,
  createRun,
  getNextRooms,
  hitRun,
  nextRoundRun,
  standRun,
  startRoom,
} from "../src/run.js";
import { replayRun, scoreRun } from "../src/replay.js";
import { buyShopItem, claimReward, useRest } from "../src/shop.js";
import type { RunAction, RunLog, RunState } from "../src/types.js";
import { ENGINE_VERSION } from "../src/version.js";

function getEventOptionId(eventId: string): string {
  const options: Record<string, string> = {
    "recruiter-offer": "accept",
    "office-coffee": "drink",
    "the-audit": "cooperate",
    "lost-drawer": "take-relic",
    overtime: "stay",
    "vending-machine": "buy",
    "server-closet": "restock",
    "exit-interview": "honest",
  };
  return options[eventId] ?? "accept";
}

function recordAutoRun(seed: string, maxSteps = 300): { log: RunLog; run: RunState } {
  let run = createRun({ seed });
  const actions: RunAction[] = [];

  for (let step = 0; step < maxSteps && run.status === "active"; step += 1) {
    if (run.pendingChoice) {
      const nextRoom = getNextRooms(run)[0]!;
      actions.push({ type: "choose", roomId: nextRoom.id });
      run = chooseRoom(run, nextRoom.id);
      continue;
    }

    if (run.currentEvent) {
      if (!run.currentEvent.resolved) {
        const optionId = getEventOptionId(run.currentEvent.eventId);
        actions.push({ type: "event", optionId });
        run = chooseEventOption(run, optionId);
      } else {
        actions.push({ type: "advance" });
        run = advanceRoom(run);
      }
      continue;
    }

    if (run.pendingReward) {
      const rewardId = run.pendingReward[0]!.id;
      actions.push({ type: "claim", rewardId });
      run = claimReward(run, rewardId);
      continue;
    }

    if (run.shop) {
      const affordable = run.shop.find((item) => !item.sold && item.price <= run.chips);
      if (affordable) {
        actions.push({ type: "buy", itemId: affordable.id });
        run = buyShopItem(run, affordable.id);
      } else {
        actions.push({ type: "advance" });
        run = advanceRoom(run);
      }
      continue;
    }

    if (!run.roomEntered) {
      actions.push({ type: "enter" });
      run = startRoom(run);
      continue;
    }

    if (run.currentCombat) {
      const combat = run.currentCombat;
      if (combat.roundPhase === "resolved") {
        actions.push({ type: "deal" });
        run = nextRoundRun(run);
        continue;
      }
      const total = handValue(combat.hand).total;
      const canHit = combat.drawPile.length + combat.discardPile.length > 0;
      if (total < 17 && canHit) {
        actions.push({ type: "hit" });
        run = hitRun(run);
      } else {
        actions.push({ type: "stand" });
        run = standRun(run);
      }
      continue;
    }

    if (run.rooms[run.roomIndex]?.type === "rest") {
      if (!run.restUsed) {
        actions.push({ type: "rest" });
        run = useRest(run);
      } else {
        actions.push({ type: "advance" });
        run = advanceRoom(run);
      }
      continue;
    }

    actions.push({ type: "advance" });
    run = advanceRoom(run);
  }

  return {
    log: {
      version: 1,
      seed,
      engineVersion: ENGINE_VERSION,
      actions,
    },
    run,
  };
}

describe("replayRun", () => {
  it("replays the recorded actions and produces the same score", () => {
    const { log, run } = recordAutoRun("replay-seed");

    expect(log.actions.length).toBeGreaterThan(0);
    expect(["won", "lost", "active"]).toContain(run.status);
    expect(replayRun(log)).toEqual(scoreRun(run));
  });

  it("is deterministic across replays", () => {
    const { log } = recordAutoRun("replay-seed");
    expect(replayRun(log)).toEqual(replayRun(log));
  });

  it("rejects an engine version mismatch", () => {
    const { log } = recordAutoRun("replay-seed");
    expect(() => replayRun({ ...log, engineVersion: "0.0.0" })).toThrow("version mismatch");
  });

  it("rejects an unsupported log version", () => {
    const { log } = recordAutoRun("replay-seed");
    expect(() => replayRun({ ...log, version: 2 as 1 })).toThrow("Unsupported");
  });

  it("rejects an invalid action", () => {
    const log: RunLog = {
      version: 1,
      seed: "invalid-action",
      engineVersion: ENGINE_VERSION,
      actions: [
        { type: "enter" },
        { type: "mulligan" },
        { type: "mulligan" },
        { type: "mulligan" },
      ],
    };

    expect(() => replayRun(log)).toThrow("No mulligans left");
  });

  it("scores a known terminal run consistently", () => {
    const { log, run } = recordAutoRun("score-seed");
    const replay = replayRun(log);

    expect(replay.status).toBe(run.status);
    expect(replay.totalChipsEarned).toBe(run.totalChipsEarned);
    expect(replay.deckSize).toBe(run.deck.length);
    expect(replay.relics).toBe(run.relics.length);
    expect(replay.score).toBeGreaterThan(0);
  });
});
