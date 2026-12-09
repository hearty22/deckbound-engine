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

function countPaths(rooms: Room[], fromId: string, targetId: string): number {
  if (fromId === targetId) {
    return 1;
  }
  const room = roomById(rooms, fromId);
  return (room.next ?? []).reduce(
    (total, nextId) => total + countPaths(rooms, nextId, targetId),
    0,
  );
}

describe("createActMap", () => {
  it("creates a deterministic nine-row map with a lobby and a boss", () => {
    const first = createActMap("map-seed");
    const second = createActMap("map-seed");

    expect(first).toHaveLength(19);
    expect(first[0]?.name).toBe("Lobby");
    expect(first[0]?.enemyId).toBe("intern");
    expect(first.filter((room) => room.type === "boss")).toHaveLength(1);
    expect(first.map((room) => [room.id, room.type, room.enemyId, room.eventId])).toEqual(
      second.map((room) => [room.id, room.type, room.enemyId, room.eventId]),
    );
  });

  it("only contains 2 or 3 rooms per intermediate row", () => {
    const rooms = createActMap("map-seed");
    for (let row = 1; row <= 7; row += 1) {
      const count = rooms.filter((room) => room.row === row).length;
      expect(count).toBeGreaterThanOrEqual(2);
      expect(count).toBeLessThanOrEqual(3);
    }
  });

  it("keeps every next id valid and every room connected to the boss", () => {
    const rooms = createActMap("map-seed");
    const boss = rooms.find((room) => room.type === "boss")!;
    const ids = new Set(rooms.map((room) => room.id));

    for (const room of rooms) {
      for (const nextId of room.next ?? []) {
        expect(ids.has(nextId)).toBe(true);
      }
      expect(canReach(rooms, room.id, boss.id)).toBe(true);
    }
  });

  it("has at least three different paths from the lobby to the boss", () => {
    const rooms = createActMap("map-seed");
    const boss = rooms.find((room) => room.type === "boss")!;
    expect(countPaths(rooms, rooms[0]!.id, boss.id)).toBeGreaterThanOrEqual(3);
  });

  it("assigns enemies by rank and events to event rooms", () => {
    const rooms = createActMap("map-seed");

    for (const room of rooms) {
      if (room.type === "combat") {
        expect(room.enemyId).toBeTruthy();
        const rank = ENEMIES[room.enemyId!]?.rank;
        if (room.row === 0 || (room.row && room.row <= 2)) {
          expect(rank).toBe("rank1");
        } else if (room.row && room.row <= 5) {
          expect(rank).toBe("rank2");
        } else {
          expect(["rank3", "elite"]).toContain(rank);
        }
      }
      if (room.type === "elite") {
        expect(room.enemyId).toBeTruthy();
        expect(["elite", "rank2", "rank3"]).toContain(ENEMIES[room.enemyId!]?.rank);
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

  it("changes the map when the seed changes", () => {
    const first = createActMap("map-seed");
    const second = createActMap("other-seed");
    const signature = (rooms: Room[]) =>
      rooms.map((room) => `${room.id}:${room.type}:${room.enemyId ?? room.eventId ?? ""}`);

    expect(signature(first)).not.toEqual(signature(second));
  });
});
