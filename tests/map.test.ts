import { describe, expect, it } from "vitest";

import { ENEMIES } from "../src/content/enemies.js";
import { createActMap } from "../src/content/rooms.js";
import type { Room } from "../src/types.js";

function roomById(rooms: Room[], id: string): Room {
  const room = rooms.find((candidate) => candidate.id === id);
  if (!room) {
    throw new Error(`Unknown room: ${id}`);
  }
  return room;
}

function reachableFrom(rooms: Room[], startId: string): Set<string> {
  const seen = new Set<string>();
  const stack = [startId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    for (const nextId of roomById(rooms, id).next ?? []) {
      stack.push(nextId);
    }
  }
  return seen;
}

function canReach(rooms: Room[], fromId: string, targetId: string): boolean {
  return reachableFrom(rooms, fromId).has(targetId);
}

function rowsOf(rooms: Room[]): Room[][] {
  const rows = new Map<number, Room[]>();
  for (const room of rooms) {
    const row = room.row ?? 0;
    const bucket = rows.get(row) ?? [];
    bucket.push(room);
    rows.set(row, bucket);
  }
  return [...rows.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([, bucket]) => bucket.sort((a, b) => (a.column ?? 0) - (b.column ?? 0)));
}

describe("createActMap", () => {
  it("creates a deterministic map with a lobby and exactly one boss", () => {
    const first = createActMap("map-seed");
    const second = createActMap("map-seed");

    expect(first[0]?.name).toBe("Lobby");
    expect(first[0]?.enemyId).toBe("intern");
    expect(first.filter((room) => room.type === "boss")).toHaveLength(1);
    expect(first.map((room) => [room.id, room.type, room.enemyId, room.eventId])).toEqual(
      second.map((room) => [room.id, room.type, room.enemyId, room.eventId]),
    );
    expect(first.map((room) => room.next)).toEqual(second.map((room) => room.next));
  });

  it("builds a variable number of layers between seven and ten", () => {
    const rows = rowsOf(createActMap("map-seed"));

    expect(rows.length).toBeGreaterThanOrEqual(7);
    expect(rows.length).toBeLessThanOrEqual(10);
    expect(rows[0]).toHaveLength(1);
    expect(rows.at(-1)).toHaveLength(1);
    for (const row of rows.slice(1, -1)) {
      expect(row.length).toBeGreaterThanOrEqual(1);
      expect(row.length).toBeLessThanOrEqual(3);
    }
  });

  it("keeps every next id valid, every room connected to the boss and no dead ends", () => {
    const rooms = createActMap("map-seed");
    const boss = rooms.find((room) => room.type === "boss")!;
    const ids = new Set(rooms.map((room) => room.id));

    for (const room of rooms) {
      for (const nextId of room.next ?? []) {
        expect(ids.has(nextId)).toBe(true);
      }
      expect(canReach(rooms, room.id, boss.id)).toBe(true);
      if (room.type !== "boss") {
        expect((room.next ?? []).length).toBeGreaterThan(0);
      }
    }
  });

  it("guarantees at least one shop, one rest and one event per act", () => {
    const rooms = createActMap("map-seed");
    const types = new Set(rooms.map((room) => room.type));

    expect(types.has("shop")).toBe(true);
    expect(types.has("rest")).toBe(true);
    expect(types.has("event")).toBe(true);
  });

  it("assigns enemies by depth and events to event rooms", () => {
    const rooms = createActMap("map-seed");
    const layers = Math.max(...rooms.map((room) => room.row ?? 0)) + 1;

    for (const room of rooms) {
      if (room.type === "combat") {
        expect(room.enemyId).toBeTruthy();
        const rank = ENEMIES[room.enemyId!]?.rank;
        const progress = (room.row ?? 0) / (layers - 1);
        if (progress < 0.34) {
          expect(rank).toBe("rank1");
        } else if (progress < 0.67) {
          expect(rank).toBe("rank2");
        } else {
          expect(rank).toBe("rank3");
        }
      }
      if (room.type === "elite") {
        expect(room.enemyId).toBeTruthy();
        expect(["elite", "rank3"]).toContain(ENEMIES[room.enemyId!]?.rank);
      }
      if (room.type === "event") {
        expect(room.eventId).toBeTruthy();
      }
    }
  });

  it("uses a unique name for every room", () => {
    const rooms = createActMap("map-seed");
    expect(new Set(rooms.map((room) => room.name)).size).toBe(rooms.length);
  });

  it("changes the map when the seed or the act changes", () => {
    const signature = (rooms: Room[]) =>
      rooms.map((room) => `${room.id}:${room.type}:${room.enemyId ?? room.eventId ?? ""}`);

    expect(signature(createActMap("map-seed"))).not.toEqual(signature(createActMap("other-seed")));
    expect(signature(createActMap("map-seed", 1))).not.toEqual(
      signature(createActMap("map-seed", 2)),
    );
  });
});
