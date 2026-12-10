import { createBoss } from "./bosses.js";
import { ENEMY_POOLS } from "./enemies.js";
import { EVENT_IDS } from "../events.js";
import { createRng, type Rng } from "../rng.js";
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
  "File Room",
  "Stairwell",
  "Reception",
  "Copy Room",
];

const ELITE_NAMES = [
  "Audit Floor",
  "Blackout Wing",
  "War Room",
  "Compliance Bay",
  "Incident Room",
  "Boardroom",
  "Executive Floor",
];

const SHOP_NAMES = ["Supply Closet", "Vault", "Corner Store", "Pawn Shop", "Kiosk"];
const REST_NAMES = ["Break Room", "Rooftop", "Quiet Room", "Lounge", "Locker Room"];
const EVENT_NAMES = [
  "HR Office",
  "Coffee Machine",
  "Lost & Found",
  "Server Closet",
  "Mail Room",
  "Exit Interview",
  "Card Table",
  "Security Booth",
];

/** Weighted pool for middle layers. Combat is the baseline, events and rests are the spice. */
const TYPE_WEIGHTS: readonly { type: RoomType; weight: number }[] = [
  { type: "combat", weight: 5 },
  { type: "event", weight: 2.6 },
  { type: "rest", weight: 1.6 },
  { type: "shop", weight: 1.3 },
  { type: "elite", weight: 1.1 },
];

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
  const used = new Map<string, number>();

  return () => {
    if (pool.length === 0) {
      pool = rng.shuffle(names);
    }
    const base = pool.pop()!;
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    return count === 1 ? base : `${base} ${count}`;
  };
}

function rankForDepth(layer: number, layers: number): EnemyRank {
  const progress = layers <= 1 ? 0 : layer / (layers - 1);
  if (progress < 0.34) {
    return "rank1";
  }
  if (progress < 0.67) {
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

function pickType(rng: Rng, layer: number): RoomType {
  const isFirstStep = layer === 1;
  const pool = TYPE_WEIGHTS.filter((entry) => {
    if (isFirstStep) {
      return entry.type === "combat" || entry.type === "event";
    }
    return true;
  });
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng.next() * total;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll <= 0) {
      return entry.type;
    }
  }
  return "combat";
}

function position(index: number, count: number): number {
  return count <= 1 ? 0.5 : index / (count - 1);
}

function link(room: Room, targetId: string): void {
  const next = room.next ?? [];
  if (!next.includes(targetId)) {
    next.push(targetId);
  }
  room.next = next;
}

/**
 * Connects two layers. Every room in the next layer gets at least one incoming
 * edge, and every room in the previous layer gets at least one outgoing edge,
 * so no branch can dead-end before the boss.
 */
function connectLayers(rng: Rng, previous: Room[], next: Room[]): void {
  for (let j = 0; j < next.length; j += 1) {
    const targetPosition = position(j, next.length);
    const candidates = previous
      .map((room, index) => ({
        room,
        distance: Math.abs(position(index, previous.length) - targetPosition),
      }))
      .sort((left, right) => left.distance - right.distance);
    const extra = candidates.length > 1 && rng.next() < 0.45 ? 1 : 0;
    for (let k = 0; k <= extra; k += 1) {
      const candidate = candidates[k];
      if (candidate) {
        link(candidate.room, next[j]!.id);
      }
    }
  }

  for (let i = 0; i < previous.length; i += 1) {
    const room = previous[i]!;
    if ((room.next ?? []).length > 0) {
      continue;
    }
    const from = position(i, previous.length);
    const nearest = next
      .map((target, index) => ({ target, distance: Math.abs(position(index, next.length) - from) }))
      .sort((left, right) => left.distance - right.distance)[0];
    if (nearest) {
      link(room, nearest.target.id);
    }
  }
}

/**
 * Builds a random act map. The number of layers (7-10), the number of rooms
 * per layer (1-3) and the room types are derived from the seed. Every act
 * guarantees at least one shop, one rest and one event, and every path
 * eventually reaches the boss.
 */
export function createActMap(seed: string, act = 1): Room[] {
  const actSeed = `${seed}:act:${act}`;
  const rng = createRng(`${actSeed}:layout`);
  const enemyPicker = createEnemyPicker(actSeed);
  const eventPicker = createEventPicker(actSeed);
  const boss = createBoss(seed, act);
  const namePickers = new Map<RoomType, () => string>();
  const layers = 7 + rng.int(4);
  const layerSizes: number[] = [1];

  for (let layer = 1; layer < layers - 1; layer += 1) {
    const roll = rng.next();
    layerSizes.push(roll < 0.2 ? 1 : roll < 0.6 ? 2 : 3);
  }
  layerSizes.push(1);

  const rows: Room[][] = [];

  for (let layer = 0; layer < layers; layer += 1) {
    const rooms: Room[] = [];
    for (let column = 0; column < layerSizes[layer]!; column += 1) {
      const isLobby = layer === 0;
      const isBoss = layer === layers - 1;
      const type: RoomType = isLobby ? "combat" : isBoss ? "boss" : pickType(rng, layer);
      const room: Room = {
        id: `a${act}-r${layer}c${column}`,
        type,
        name: "",
        row: layer,
        column,
        next: [],
      };

      if (isLobby) {
        room.name = "Lobby";
        room.enemyId = "intern";
      } else if (isBoss) {
        room.enemy = boss;
        room.enemyId = boss.id;
        room.name = boss.name;
      } else {
        if (!namePickers.has(type)) {
          namePickers.set(type, createNamePicker(actSeed, type));
        }
        room.name = namePickers.get(type)!();
        if (type === "combat" || type === "elite") {
          room.enemyId = enemyPicker(type === "elite" ? "elite" : rankForDepth(layer, layers));
        } else if (type === "event") {
          room.eventId = eventPicker();
        }
      }

      rooms.push(room);
    }
    rows.push(rooms);
  }

  // Guarantee at least one shop, one rest and one event in every act.
  const middle = rows.slice(1, -1).flat();
  for (const required of ["shop", "rest", "event"] as RoomType[]) {
    if (middle.some((room) => room.type === required)) {
      continue;
    }
    const candidates = middle.filter((room) => room.type === "combat" || room.type === "elite");
    if (candidates.length === 0) {
      continue;
    }
    const room = candidates[rng.int(candidates.length)]!;
    if (!namePickers.has(required)) {
      namePickers.set(required, createNamePicker(actSeed, required));
    }
    room.type = required;
    room.enemyId = undefined;
    room.name = namePickers.get(required)!();
    if (required === "event") {
      room.eventId = eventPicker();
    }
  }

  for (let layer = 0; layer < rows.length - 1; layer += 1) {
    connectLayers(rng, rows[layer]!, rows[layer + 1]!);
  }

  return rows.flat();
}

/** Linear act kept for tests and consumers that pass their own rooms. */
export function createActOneRooms(seed = "act-one"): Room[] {
  return createActMap(seed, 1);
}
