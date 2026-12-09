import { createBoss } from "./bosses.js";
import { ENEMY_POOLS } from "./enemies.js";
import { EVENT_IDS } from "../events.js";
import { createRng } from "../rng.js";
import type { EnemyRank, Room, RoomType } from "../types.js";

const COMBAT_NAMES = [
  "Open Office",
  "Server Room",
  "Parking Lot",
  "Print Room",
  "Meeting Room",
  "Data Center",
  "Warehouse",
  "Loading Dock",
];

const ELITE_NAMES = [
  "Audit Floor",
  "Blackout Wing",
  "War Room",
  "Compliance Bay",
  "Incident Room",
  "Boardroom",
];
const SHOP_NAMES = ["Supply Closet", "Vault", "Corner Store"];
const REST_NAMES = ["Break Room", "Rooftop", "Quiet Room"];
const EVENT_NAMES = [
  "HR Office",
  "Coffee Machine",
  "Lost & Found",
  "Server Closet",
  "Mail Room",
  "Exit Interview",
];

const ROW_TYPES: Record<number, RoomType[]> = {
  1: ["combat", "combat"],
  2: ["combat", "combat", "event"],
  3: ["combat", "elite", "event"],
  4: ["combat", "shop", "rest"],
  5: ["combat", "elite", "event"],
  6: ["combat", "rest", "shop"],
  7: ["elite", "elite", "event"],
};

const ROW_COUNTS = [1, 2, 3, 2, 3, 2, 3, 2, 1];

function namesFor(type: RoomType): string[] {
  switch (type) {
    case "combat":
      return COMBAT_NAMES;
    case "elite":
      return ELITE_NAMES;
    case "shop":
      return SHOP_NAMES;
    case "rest":
      return REST_NAMES;
    case "event":
      return EVENT_NAMES;
    case "boss":
      return ["The House"];
  }
}

function createNamePicker(seed: string, type: RoomType): () => string {
  const names = namesFor(type);
  const rng = createRng(`${seed}:names:${type}`);
  let pool = rng.shuffle(names);

  return () => {
    if (pool.length === 0) {
      pool = rng.shuffle(names);
    }
    return pool.pop()!;
  };
}

function rankForRow(row: number): EnemyRank {
  if (row <= 2) {
    return "rank1";
  }
  if (row <= 5) {
    return "rank2";
  }
  return "rank3";
}

function createEnemyPicker(seed: string) {
  const rng = createRng(`${seed}:enemies`);
  const used = new Set<string>();

  return (rank: EnemyRank): string => {
    const fresh = ENEMY_POOLS[rank].filter((id) => !used.has(id));
    const pool = fresh.length > 0 ? fresh : [...ENEMY_POOLS[rank]];
    const id = pool[rng.int(pool.length)]!;
    used.add(id);
    return id;
  };
}

function createEventPicker(seed: string) {
  const rng = createRng(`${seed}:events`);
  let pool = rng.shuffle([...EVENT_IDS]);

  return (): string => {
    if (pool.length === 0) {
      pool = rng.shuffle([...EVENT_IDS]);
    }
    return pool.pop()!;
  };
}

function connectRows(previous: Room[], next: Room[]): void {
  if (previous.length === 1) {
    previous[0]!.next = next.map((room) => room.id);
    return;
  }

  for (const room of previous) {
    const position = (room.column ?? 0) / Math.max(1, previous.length - 1);
    const targets = next.filter((candidate) => {
      const candidatePosition = (candidate.column ?? 0) / Math.max(1, next.length - 1);
      return Math.abs(position - candidatePosition) <= 0.55;
    });
    room.next = (targets.length > 0 ? targets : [next[0]!]).map((target) => target.id);
  }

  for (const candidate of next) {
    const hasIncoming = previous.some((room) => room.next?.includes(candidate.id));
    if (hasIncoming) {
      continue;
    }
    const nearest = previous.reduce(
      (best, room) => {
        const roomPosition = (room.column ?? 0) / Math.max(1, previous.length - 1);
        const candidatePosition = (candidate.column ?? 0) / Math.max(1, next.length - 1);
        const distance = Math.abs(roomPosition - candidatePosition);
        return distance < best.distance ? { room, distance } : best;
      },
      { room: previous[0]!, distance: Number.POSITIVE_INFINITY },
    );
    nearest.room.next = [...(nearest.room.next ?? []), candidate.id];
  }
}

/**
 * Builds the act map. The layout is a 9-row graph: Lobby, seven rows of
 * two or three rooms, and The House. Every row reaches the next one, so
 * there are always several paths from start to boss.
 */
export function createActMap(seed: string, act = 1): Room[] {
  const actSeed = `${seed}:act:${act}`;
  const rng = createRng(`${actSeed}:layout`);
  const enemyPicker = createEnemyPicker(actSeed);
  const eventPicker = createEventPicker(actSeed);
  const boss = createBoss(seed, act);
  const namePickers = new Map<RoomType, () => string>();
  const rows: Room[][] = [];

  for (let row = 0; row < ROW_COUNTS.length; row += 1) {
    const count = ROW_COUNTS[row]!;
    const types =
      row === 0
        ? (["combat"] as RoomType[])
        : row === ROW_COUNTS.length - 1
          ? (["boss"] as RoomType[])
          : rng.shuffle([...ROW_TYPES[row]!]);

    const rooms: Room[] = [];
    for (let column = 0; column < count; column += 1) {
      const type = types[column]!;
      let name: string;
      if (row === 0) {
        name = "Lobby";
      } else if (type === "boss") {
        name = "The House";
      } else {
        if (!namePickers.has(type)) {
          namePickers.set(type, createNamePicker(actSeed, type));
        }
        name = namePickers.get(type)!();
      }

      const room: Room = {
        id: `a${act}-r${row}c${column}`,
        type,
        name,
        row,
        column,
        next: [],
      };

      if (row === 0) {
        room.enemyId = "intern";
      } else if (type === "combat" || type === "elite") {
        room.enemyId = enemyPicker(type === "elite" ? "elite" : rankForRow(row));
      } else if (type === "event") {
        room.eventId = eventPicker();
      } else if (type === "boss") {
        room.enemy = boss;
        room.enemyId = boss.id;
        room.name = boss.name;
      }

      rooms.push(room);
    }
    rows.push(rooms);
  }

  for (let row = 0; row < rows.length - 1; row += 1) {
    connectRows(rows[row]!, rows[row + 1]!);
  }

  return rows.flat();
}

/** Linear act kept for tests and consumers that pass their own rooms. */
export function createActOneRooms(seed = "act-one"): Room[] {
  return createActMap(seed, 1);
}
