import type { Enemy } from "../types.js";

export const ENEMIES: Record<string, Enemy> = {
  intern: {
    id: "intern",
    name: "The Intern",
    maxHp: 45,
    attack: 1,
    weakSuit: "hearts",
    rewardChips: 10,
  },
  legacy: {
    id: "legacy",
    name: "Legacy Monolith",
    maxHp: 60,
    attack: 2,
    weakSuit: "diamonds",
    rewardChips: 12,
  },
  spike: {
    id: "spike",
    name: "Traffic Spike",
    maxHp: 75,
    attack: 2,
    weakSuit: "clubs",
    rewardChips: 14,
  },
  auditor: {
    id: "auditor",
    name: "The Auditor",
    maxHp: 90,
    attack: 3,
    weakSuit: "spades",
    rewardChips: 18,
  },
  blackout: {
    id: "blackout",
    name: "Blackout",
    maxHp: 110,
    attack: 3,
    weakSuit: "hearts",
    rewardChips: 20,
  },
  "the-house": {
    id: "the-house",
    name: "The House",
    maxHp: 180,
    attack: 4,
    weakSuit: "spades",
    rewardChips: 50,
  },
};

export function getEnemy(id: string): Enemy {
  const enemy = ENEMIES[id];
  if (!enemy) {
    throw new Error(`Unknown enemy: ${id}`);
  }
  return enemy;
}
