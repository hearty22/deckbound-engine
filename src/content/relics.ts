import type { Relic } from "../types.js";

export const RELIC_POOL: readonly Relic[] = [
  { id: "lucky-coin", name: "Lucky Coin", chips: 10 },
  { id: "red-thread", name: "Red Thread", mult: 1 },
  { id: "loaded-die", name: "Loaded Die", chips: 5, mult: 1 },
  { id: "insurance", name: "Insurance Policy", chips: 20 },
  { id: "marked-deck", name: "Marked Deck", mult: 2 },
  { id: "house-cut", name: "House Cut", chips: 15 },
];

export function relicPrice(relic: Relic): number {
  return 10 + (relic.chips ?? 0) + (relic.mult ?? 0) * 8;
}
