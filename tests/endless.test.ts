import { describe, expect, it } from "vitest";

import { createStarterDeck } from "../src/cards.js";
import { createBoss } from "../src/content/bosses.js";
import { createRun, standRun, startRoom } from "../src/run.js";
import type { Enemy, Room } from "../src/types.js";

import { stageLoss, stageWin } from "./helpers.js";

const weak: Enemy = {
  id: "weak",
  name: "Weak Enemy",
  maxHp: 1,
  attack: 2,
  weakSuit: "spades",
  rewardChips: 10,
};

const heavy: Enemy = {
  ...weak,
  id: "heavy",
  maxHp: 999,
  attack: 2,
};

describe("endless run", () => {
  it("starts with act 1, armor and the 24-card deck", () => {
    const run = createRun({ seed: "endless-seed" });
    expect(run.act).toBe(1);
    expect(run.endless).toBe(true);
    expect(run.armor).toBe(2);
    expect(run.deck).toHaveLength(24);
    expect(run.rooms[0]?.id.startsWith("a1-")).toBe(true);
  });

  it("generates a deterministic boss with three phases", () => {
    const first = createBoss("boss-seed", 2);
    const second = createBoss("boss-seed", 2);

    expect(first).toEqual(second);
    expect(first.phases).toHaveLength(2);
    expect(first.modifiers).toHaveLength(2);
    expect(first.phases?.[1]?.threshold).toBe(0.33);
    expect(first.maxHp).toBeGreaterThan(150);
  });

  it("absorbs enemy attacks with armor before touching the deck", () => {
    const rooms: Room[] = [{ id: "fight", type: "combat", name: "Fight", enemyId: "heavy" }];
    const run = createRun({
      seed: "armor-seed",
      rooms,
      deck: createStarterDeck(),
      endless: false,
    });
    const entered = startRoom(run, { heavy });
    expect(entered.currentCombat?.armor).toBe(2);

    const next = standRun({
      ...entered,
      currentCombat: stageLoss({ ...entered.currentCombat!, enemy: heavy }),
    });
    expect(next.currentCombat?.armor).toBe(0);
    expect(next.currentCombat?.deck).toHaveLength(24);
    expect(next.currentCombat?.events.some((event) => event.type === "enemy-attacked")).toBe(true);
  });

  it("moves to the next act after a boss win in endless mode", () => {
    const rooms: Room[] = [{ id: "boss", type: "boss", name: "Boss", enemyId: "weak" }];
    const run = createRun({
      seed: "next-act-seed",
      rooms,
      deck: createStarterDeck(),
      endless: true,
    });
    const inCombat = startRoom(run, { weak });
    const next = standRun({ ...inCombat, currentCombat: stageWin(inCombat.currentCombat!) });

    expect(next.status).toBe("active");
    expect(next.act).toBe(2);
    expect(next.rooms[0]?.id.startsWith("a2-")).toBe(true);
    expect(next.roomIndex).toBe(0);
    expect(next.events.some((event) => event.type === "act-completed")).toBe(true);
  });

  it("creates a different boss per act", () => {
    const act1 = createBoss("boss-seed", 1);
    const act3 = createBoss("boss-seed", 3);
    expect(act1.name).toBe("The House");
    expect(act3.name).not.toBe(act1.name);
    expect(act3.maxHp).toBeGreaterThan(act1.maxHp);
  });
});

describe("boss phases", () => {
  it("advances to phase 2 when the boss drops below two thirds", () => {
    const boss: Enemy = {
      id: "phase-boss",
      name: "Phase Boss",
      maxHp: 200,
      attack: 1,
      weakSuit: "hearts",
      rewardChips: 10,
      phases: [
        { threshold: 0.66, name: "Phase 2", modifiers: ["enraged"], attackBonus: 1 },
        { threshold: 0.33, name: "Phase 3", modifiers: ["taxing"], attackBonus: 1 },
      ],
    };
    const rooms: Room[] = [{ id: "boss", type: "boss", name: "Boss", enemyId: "phase-boss" }];
    const run = createRun({ seed: "phase-seed", rooms, deck: createStarterDeck(), endless: false });
    const entered = startRoom(run, { "phase-boss": boss });
    const next = standRun({
      ...entered,
      currentCombat: stageWin(entered.currentCombat!),
    });

    expect(next.currentCombat?.phase).toBeGreaterThanOrEqual(2);
    expect(next.currentCombat?.events.some((event) => event.type === "boss-phase")).toBe(true);
  });
});
