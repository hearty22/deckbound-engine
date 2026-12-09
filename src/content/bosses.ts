import { createRng } from "../rng.js";
import type { BossModifier, BossModifierId, BossPhase, Enemy, Suit } from "../types.js";

export const BOSS_MODIFIERS: Record<BossModifierId, BossModifier> = {
  armored: {
    id: "armored",
    name: "Armored",
    description: "Gana armadura al cambiar de fase.",
  },
  enraged: {
    id: "enraged",
    name: "Enraged",
    description: "Ataca más fuerte cuando está bajo 50% de vida.",
  },
  taxing: {
    id: "taxing",
    name: "Taxing",
    description: "Sus ataques descartan una carta extra.",
  },
  regenerating: {
    id: "regenerating",
    name: "Regenerating",
    description: "Recupera vida después de atacar.",
  },
  shuffler: {
    id: "shuffler",
    name: "Shuffler",
    description: "Mezcla la baraja al final de cada turno.",
  },
  "suit-shift": {
    id: "suit-shift",
    name: "Suit Shift",
    description: "Cambia su debilidad al entrar en fase 3.",
  },
  greedy: {
    id: "greedy",
    name: "Greedy",
    description: "Se queda con algunas fichas al terminar el combate.",
  },
};

interface BossArchetype {
  id: string;
  name: string;
  maxHp: number;
  attack: number;
  weakSuit: Suit;
}

export const BOSS_ARCHETYPES: readonly BossArchetype[] = [
  { id: "house", name: "The House", maxHp: 150, attack: 3, weakSuit: "spades" },
  { id: "auditor", name: "The Auditor", maxHp: 145, attack: 3, weakSuit: "diamonds" },
  { id: "dealer", name: "The Dealer", maxHp: 140, attack: 4, weakSuit: "hearts" },
  { id: "landlord", name: "The Landlord", maxHp: 160, attack: 2, weakSuit: "clubs" },
  { id: "collector", name: "The Collector", maxHp: 155, attack: 3, weakSuit: "spades" },
  { id: "consultant", name: "The Consultant", maxHp: 150, attack: 3, weakSuit: "diamonds" },
];

const TITLES = [
  "Overtime",
  "The Foreclosure",
  "Final Notice",
  "The Merge",
  "Liquidation",
  "The Audit",
  "Hostile Takeover",
  "The Last Hand",
];

const SUITS: readonly Suit[] = ["hearts", "diamonds", "clubs", "spades"];

function pickModifiers(
  rng: ReturnType<typeof createRng>,
  count: number,
  used: Set<BossModifierId>,
): BossModifierId[] {
  const pool = (Object.keys(BOSS_MODIFIERS) as BossModifierId[]).filter((id) => !used.has(id));
  const picked: BossModifierId[] = [];
  while (picked.length < count && pool.length > 0) {
    const index = rng.int(pool.length);
    const [id] = pool.splice(index, 1);
    if (id) {
      picked.push(id);
      used.add(id);
    }
  }
  return picked;
}

/**
 * Generates a deterministic boss for the given act.
 * Act 1 is always The House; later acts mix archetypes, modifiers and phases.
 */
export function createBoss(seed: string, act: number): Enemy {
  const rng = createRng(`${seed}:boss:${act}`);
  const archetype =
    act === 1 ? BOSS_ARCHETYPES[0]! : BOSS_ARCHETYPES[rng.int(BOSS_ARCHETYPES.length)]!;
  const used = new Set<BossModifierId>();
  const modifiers = pickModifiers(rng, 2, used);

  const phase2Modifiers = pickModifiers(rng, 1, used);
  const phase3Modifiers = pickModifiers(rng, 1, used);
  const shiftedSuit = SUITS.filter((suit) => suit !== archetype.weakSuit)[rng.int(3)]!;

  const phases: BossPhase[] = [
    {
      threshold: 0.66,
      name: "Phase 2",
      modifiers: phase2Modifiers,
      attackBonus: 1,
    },
    {
      threshold: 0.33,
      name: "Phase 3",
      modifiers: phase3Modifiers,
      attackBonus: 1,
      weakSuit: used.has("suit-shift") ? shiftedSuit : undefined,
    },
  ];

  const title = act === 1 ? "The House" : `${archetype.name}: ${TITLES[rng.int(TITLES.length)]}`;
  const hpScale = 1 + 0.42 * (act - 1);
  const attackScale = Math.floor((act - 1) / 2);

  return {
    id: `boss-${act}-${archetype.id}`,
    name: title,
    maxHp: Math.round(archetype.maxHp * hpScale),
    attack: archetype.attack + attackScale,
    weakSuit: archetype.weakSuit,
    rewardChips: 40 + act * 15,
    rank: "boss",
    archetype: archetype.id,
    modifiers,
    phases,
  };
}

export function getBossModifier(id: BossModifierId): BossModifier {
  return BOSS_MODIFIERS[id];
}
