import type { Card, CombatState, Rank, Suit } from "../src/types.js";

const SUIT_CODES = {
  H: "hearts",
  D: "diamonds",
  C: "clubs",
  S: "spades",
} as const;

type SuitCode = keyof typeof SUIT_CODES;

/** Builds a card from a compact code such as "HK" or "S10". */
export function card(code: string): Card {
  const suit = SUIT_CODES[code[0] as SuitCode] as Suit | undefined;
  const rank = code.slice(1) as Rank | undefined;
  if (!suit || !rank) {
    throw new Error(`Invalid card code: ${code}`);
  }
  return { id: `${suit}-${rank}-${Math.random()}`, suit, rank };
}

export function hand(...codes: string[]): Card[] {
  return codes.map(card);
}

/** Places a twenty against a dealer seventeen, so standing wins the round. */
export function stageWin(combat: CombatState): CombatState {
  return {
    ...combat,
    hand: hand("HK", "DQ"),
    dealerHand: [card("S10")],
    dealerHole: card("C7"),
    roundPhase: "player",
  };
}

/** Places a sixteen against a dealer seventeen, so standing loses the round. */
export function stageLoss(combat: CombatState): CombatState {
  return {
    ...combat,
    hand: hand("HK", "D6"),
    dealerHand: [card("S10")],
    dealerHole: card("C7"),
    roundPhase: "player",
  };
}
