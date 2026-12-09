import { describe, expect, it } from "vitest";

import { createStarterDeck } from "../src/cards.js";
import {
  advanceRoom,
  chooseRoom,
  createRun,
  getNextRooms,
  getRunSummary,
  retreatRun,
  standRun,
  startRoom,
} from "../src/run.js";
import { claimReward, skipReward } from "../src/shop.js";
import type { Enemy, Room } from "../src/types.js";

import { stageLoss, stageWin } from "./helpers.js";

const weak: Enemy = {
  id: "weak",
  name: "Weak Enemy",
  maxHp: 1,
  attack: 1,
  weakSuit: "spades",
  rewardChips: 10,
};

const tough: Enemy = {
  id: "tough",
  name: "Tough Enemy",
  maxHp: 9999,
  attack: 1,
  weakSuit: "spades",
  rewardChips: 20,
};

const lethal: Enemy = {
  ...tough,
  id: "lethal",
  attack: 99,
};

function testRooms(): Room[] {
  return [
    { id: "room-1", type: "combat", name: "Room 1", enemyId: "weak" },
    { id: "shop", type: "shop", name: "Shop" },
    { id: "boss", type: "boss", name: "Boss", enemyId: "weak" },
  ];
}

describe("createRun", () => {
  it("starts with a twenty-four-card deck and the first room", () => {
    const run = createRun({ seed: "run-1", rooms: testRooms(), deck: createStarterDeck() });
    const summary = getRunSummary(run);

    expect(run.status).toBe("active");
    expect(run.deck).toHaveLength(24);
    expect(run.roomIndex).toBe(0);
    expect(summary.roomName).toBe("Room 1");
    expect(summary.deckSize).toBe(24);
  });
});

describe("startRoom", () => {
  it("starts a combat for combat rooms", () => {
    const run = createRun({ seed: "run-1", rooms: testRooms(), deck: createStarterDeck() });
    const next = startRoom(run, { weak });

    expect(next.currentCombat).not.toBeNull();
    expect(next.events.some((event) => event.type === "room-entered")).toBe(true);
  });

  it("does not start a combat for shop rooms", () => {
    const run = createRun({
      seed: "run-1",
      rooms: [
        { id: "shop", type: "shop", name: "Shop" },
        { id: "room-1", type: "combat", name: "Room 1", enemyId: "weak" },
      ],
      deck: createStarterDeck(),
    });
    const next = startRoom(run, { weak });

    expect(next.currentCombat).toBeNull();
  });

  it("rejects starting a room twice", () => {
    const run = createRun({ seed: "run-1", rooms: testRooms(), deck: createStarterDeck() });
    const next = startRoom(run, { weak });

    expect(() => startRoom(next, { weak })).toThrow("already in progress");
  });
});

describe("combat resolution", () => {
  it("rewards chips and opens a reward choice", () => {
    const run = createRun({ seed: "run-1", rooms: testRooms(), deck: createStarterDeck() });
    const inCombat = startRoom(run, { weak });
    const next = standRun({ ...inCombat, currentCombat: stageWin(inCombat.currentCombat!) });

    expect(next.currentCombat).toBeNull();
    expect(next.roomIndex).toBe(0);
    expect(next.chips).toBe(10);
    expect(next.totalChipsEarned).toBe(10);
    expect(next.pendingReward).toHaveLength(3);
    expect(next.status).toBe("active");
    expect(next.events.some((event) => event.type === "combat-won")).toBe(true);

    const reward = next.pendingReward![0]!;
    const afterReward = claimReward(next, reward.id);
    expect(afterReward.pendingReward).toBeNull();
    expect(afterReward.roomIndex).toBe(1);
    expect(afterReward.deck).toHaveLength(next.deck.length + 1);
  });

  it("skips a reward and advances without adding a card", () => {
    const run = createRun({ seed: "run-1", rooms: testRooms(), deck: createStarterDeck() });
    const inCombat = startRoom(run, { weak });
    const afterWin = standRun({ ...inCombat, currentCombat: stageWin(inCombat.currentCombat!) });
    const next = skipReward(afterWin);

    expect(next.pendingReward).toBeNull();
    expect(next.roomIndex).toBe(1);
    expect(next.deck).toHaveLength(afterWin.deck.length);
  });

  it("wins the run after the boss", () => {
    const run = createRun({
      seed: "run-1",
      rooms: [{ id: "boss", type: "boss", name: "Boss", enemyId: "weak" }],
      deck: createStarterDeck(),
    });
    const inCombat = startRoom(run, { weak });
    const next = standRun({ ...inCombat, currentCombat: stageWin(inCombat.currentCombat!) });

    expect(next.status).toBe("won");
    expect(next.chips).toBe(10);
    expect(next.totalChipsEarned).toBe(10);
    expect(next.pendingReward).toBeNull();
    expect(next.events.some((event) => event.type === "run-won")).toBe(true);
  });

  it("retreats and advances without a reward", () => {
    const run = createRun({
      seed: "run-1",
      rooms: [
        { id: "room-1", type: "combat", name: "Room 1", enemyId: "tough" },
        { id: "boss", type: "boss", name: "Boss", enemyId: "weak" },
      ],
      deck: createStarterDeck(),
    });
    const inCombat = startRoom(run, { tough });
    const afterWin = standRun({ ...inCombat, currentCombat: stageWin(inCombat.currentCombat!) });
    const next = retreatRun(afterWin);

    expect(next.currentCombat).toBeNull();
    expect(next.roomIndex).toBe(1);
    expect(next.chips).toBe(0);
    expect(next.status).toBe("active");
    expect(next.deck).toHaveLength(24);
    expect(next.armor).toBe(2);
  });

  it("loses the run when the deck empties", () => {
    const run = createRun({
      seed: "run-1",
      rooms: [{ id: "room-1", type: "combat", name: "Room 1", enemyId: "lethal" }],
      deck: createStarterDeck(),
    });
    const inCombat = startRoom(run, { lethal });
    const combat = stageLoss({
      ...inCombat.currentCombat!,
      deck: [],
      drawPile: [],
      discardPile: [],
    });
    const next = standRun({ ...inCombat, currentCombat: combat });

    expect(next.status).toBe("lost");
    expect(next.deck).toHaveLength(0);
    expect(next.events.some((event) => event.type === "run-lost")).toBe(true);
  });
});

describe("branching", () => {
  it("opens a choice when the current room has several exits", () => {
    const rooms: Room[] = [
      { id: "shop", type: "shop", name: "Shop", next: ["left", "right"] },
      { id: "left", type: "rest", name: "Left", next: ["boss"] },
      { id: "right", type: "rest", name: "Right", next: ["boss"] },
      { id: "boss", type: "boss", name: "Boss", enemyId: "weak" },
    ];
    const run = createRun({ seed: "branch-seed", rooms, deck: createStarterDeck() });
    const entered = startRoom(run);
    const advanced = advanceRoom(entered);

    expect(advanced.pendingChoice).toBe(true);
    expect(getNextRooms(advanced).map((room) => room.id)).toEqual(["left", "right"]);

    const chosen = chooseRoom(advanced, "right");
    expect(chosen.rooms[chosen.roomIndex]?.id).toBe("right");
    expect(chosen.pendingChoice).toBe(false);
    expect(chosen.roomEntered).toBe(false);
  });

  it("rejects an unreachable room", () => {
    const rooms: Room[] = [
      { id: "shop", type: "shop", name: "Shop", next: ["left", "right"] },
      { id: "left", type: "rest", name: "Left", next: ["boss"] },
      { id: "right", type: "rest", name: "Right", next: ["boss"] },
      { id: "boss", type: "boss", name: "Boss", enemyId: "weak" },
    ];
    const run = createRun({ seed: "branch-seed", rooms, deck: createStarterDeck() });
    const advanced = advanceRoom(startRoom(run));

    expect(() => chooseRoom(advanced, "boss")).toThrow("not reachable");
  });
});

describe("advanceRoom", () => {
  it("advances through a shop after claiming the reward", () => {
    const run = createRun({ seed: "run-1", rooms: testRooms(), deck: createStarterDeck() });
    const inCombat = startRoom(run, { weak });
    const afterFirst = standRun({
      ...inCombat,
      currentCombat: stageWin(inCombat.currentCombat!),
    });
    const afterReward = claimReward(afterFirst, afterFirst.pendingReward![0]!.id);
    const afterShop = advanceRoom(afterReward);

    expect(afterShop.roomIndex).toBe(2);
    expect(afterShop.rooms[afterShop.roomIndex]?.type).toBe("boss");
  });
});

describe("determinism", () => {
  it("deals the same combat for the same run seed", () => {
    const first = startRoom(
      createRun({ seed: "same-seed", rooms: testRooms(), deck: createStarterDeck() }),
      { weak },
    );
    const second = startRoom(
      createRun({ seed: "same-seed", rooms: testRooms(), deck: createStarterDeck() }),
      { weak },
    );

    expect(first.currentCombat?.hand.map((card) => card.id)).toEqual(
      second.currentCombat?.hand.map((card) => card.id),
    );
  });
});
