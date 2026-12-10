import { describe, expect, it } from "vitest";

import { createStarterDeck } from "../src/cards.js";
import { chooseEventOption, EVENT_IDS, getEvent } from "../src/events.js";
import { advanceRoom, chooseRoom, createRun, getNextRooms, startRoom } from "../src/run.js";
import type { Room } from "../src/types.js";

const boss: Room = { id: "boss", type: "boss", name: "Boss", enemyId: "intern" };

function eventRooms(eventId: string): Room[] {
  return [{ id: "event", type: "event", name: "Event", eventId, next: ["boss"] }, boss];
}

describe("events", () => {
  it("opens the event when the room starts", () => {
    const run = createRun({
      seed: "event-seed",
      rooms: eventRooms("office-coffee"),
      deck: createStarterDeck(),
    });
    const entered = startRoom(run);

    expect(entered.currentCombat).toBeNull();
    expect(entered.currentEvent).toEqual({
      eventId: "office-coffee",
      resolved: false,
      outcome: null,
    });
  });

  it("applies an option and records the outcome", () => {
    const run = createRun({
      seed: "event-seed",
      rooms: eventRooms("office-coffee"),
      deck: createStarterDeck(),
    });
    const entered = startRoom(run);
    const next = chooseEventOption(entered, "drink");

    expect(next.currentEvent?.resolved).toBe(true);
    expect(next.deck).toHaveLength(27);
    expect(next.currentEvent?.outcome?.message).toContain("+3 cartas");
    expect(next.events.some((event) => event.type === "event-resolved")).toBe(true);
  });

  it("rejects an unknown or repeated option", () => {
    const run = createRun({
      seed: "event-seed",
      rooms: eventRooms("office-coffee"),
      deck: createStarterDeck(),
    });
    const entered = startRoom(run);

    expect(() => chooseEventOption(entered, "missing")).toThrow("Unknown event option");
    const resolved = chooseEventOption(entered, "drink");
    expect(() => chooseEventOption(resolved, "sell")).toThrow("already resolved");
  });

  it("requires chips for paid options", () => {
    const run = createRun({
      seed: "event-seed",
      rooms: eventRooms("vending-machine"),
      deck: createStarterDeck(),
    });
    const entered = startRoom(run);

    expect(() => chooseEventOption(entered, "buy")).toThrow("You need 10 chips");
  });

  it("removes cards but never empties the deck", () => {
    const run = createRun({
      seed: "event-seed",
      rooms: eventRooms("the-audit"),
      deck: createStarterDeck().slice(0, 1),
    });
    const entered = startRoom(run);
    const next = chooseEventOption(entered, "cooperate");

    expect(next.deck).toHaveLength(1);
    expect(next.currentEvent?.outcome?.message).toContain("no se removió");
  });

  it("advances after the outcome and opens a choice when the map branches", () => {
    const rooms: Room[] = [
      { id: "event", type: "event", name: "Event", eventId: "office-coffee", next: ["a", "b"] },
      { id: "a", type: "shop", name: "A", next: ["boss"] },
      { id: "b", type: "rest", name: "B", next: ["boss"] },
      boss,
    ];
    const run = createRun({ seed: "event-seed", rooms, deck: createStarterDeck() });
    const entered = startRoom(run);
    const resolved = chooseEventOption(entered, "drink");
    const advanced = advanceRoom(resolved);

    expect(advanced.pendingChoice).toBe(true);
    expect(getNextRooms(advanced).map((room) => room.id)).toEqual(["a", "b"]);

    const chosen = chooseRoom(advanced, "b");
    expect(chosen.rooms[chosen.roomIndex]?.id).toBe("b");
    expect(chosen.pendingChoice).toBe(false);
  });

  it("exposes at least fourteen events with two or three meaningful options", () => {
    expect(EVENT_IDS.length).toBeGreaterThanOrEqual(14);

    for (const eventId of EVENT_IDS) {
      const event = getEvent(eventId);
      expect(event.options.length).toBeGreaterThanOrEqual(2);
      expect(event.options.length).toBeLessThanOrEqual(3);

      for (const option of event.options) {
        expect(option.effects.length).toBeGreaterThan(0);
        const hasPositive = option.effects.some(
          (effect) =>
            effect.type === "relic" ||
            effect.type === "add-card" ||
            effect.type === "heal" ||
            (effect.type === "chips" && effect.amount > 0) ||
            (effect.type === "armor" && effect.amount > 0),
        );
        expect(hasPositive).toBe(true);
      }
    }
  });

  it("balances armor changes so the run never goes below zero", () => {
    const run = createRun({
      seed: "event-seed",
      rooms: eventRooms("dealer-insurance"),
      deck: createStarterDeck(),
    });
    const entered = startRoom(run);
    const next = chooseEventOption(entered, "report");

    expect(next.armor).toBe(1);
  });
});
