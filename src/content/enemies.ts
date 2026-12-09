import type { Enemy, EnemyRank } from "../types.js";

export const ENEMIES: Record<string, Enemy> = {
  intern: {
    id: "intern",
    name: "The Intern",
    maxHp: 40,
    attack: 1,
    weakSuit: "hearts",
    rewardChips: 10,
    rank: "rank1",
  },
  legacy: {
    id: "legacy",
    name: "Legacy Monolith",
    maxHp: 55,
    attack: 2,
    weakSuit: "diamonds",
    rewardChips: 12,
    rank: "rank1",
  },
  "coffee-run": {
    id: "coffee-run",
    name: "Coffee Run",
    maxHp: 50,
    attack: 1,
    weakSuit: "clubs",
    rewardChips: 11,
    rank: "rank1",
  },
  spike: {
    id: "spike",
    name: "Traffic Spike",
    maxHp: 70,
    attack: 2,
    weakSuit: "clubs",
    rewardChips: 14,
    rank: "rank2",
  },
  "merge-conflict": {
    id: "merge-conflict",
    name: "Merge Conflict",
    maxHp: 80,
    attack: 2,
    weakSuit: "diamonds",
    rewardChips: 16,
    rank: "rank2",
  },
  blackout: {
    id: "blackout",
    name: "Blackout",
    maxHp: 90,
    attack: 3,
    weakSuit: "hearts",
    rewardChips: 20,
    rank: "rank2",
  },
  auditor: {
    id: "auditor",
    name: "The Auditor",
    maxHp: 95,
    attack: 2,
    weakSuit: "spades",
    rewardChips: 18,
    rank: "elite",
  },
  overtime: {
    id: "overtime",
    name: "Overtime",
    maxHp: 100,
    attack: 3,
    weakSuit: "clubs",
    rewardChips: 22,
    rank: "rank3",
  },
  consultant: {
    id: "consultant",
    name: "The Consultant",
    maxHp: 110,
    attack: 3,
    weakSuit: "spades",
    rewardChips: 24,
    rank: "rank3",
  },
  "the-house": {
    id: "the-house",
    name: "The House",
    maxHp: 150,
    attack: 3,
    weakSuit: "spades",
    rewardChips: 50,
    rank: "boss",
  },
};

/** Enemies available for each rank. Map generation draws from these pools. */
export const ENEMY_POOLS: Record<EnemyRank, readonly string[]> = {
  rank1: ["intern", "legacy", "coffee-run"],
  rank2: ["spike", "merge-conflict", "blackout"],
  rank3: ["auditor", "overtime", "consultant"],
  // The Auditor is the only true elite, but Blackout and The Consultant
  // can appear as elites so the pool is never empty.
  elite: ["auditor", "blackout", "consultant"],
  boss: ["the-house"],
};

export function getEnemy(id: string): Enemy {
  const enemy = ENEMIES[id];
  if (!enemy) {
    throw new Error(`Unknown enemy: ${id}`);
  }
  return enemy;
}

export function enemiesForRank(rank: EnemyRank): Enemy[] {
  return ENEMY_POOLS[rank].map(getEnemy);
}
