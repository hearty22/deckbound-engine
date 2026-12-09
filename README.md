# Deckbound Engine

[![CI](https://github.com/hearty22/deckbound-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/hearty22/deckbound-engine/actions/workflows/ci.yml)

Deterministic poker roguelite engine: cards, hand evaluation, scoring, and the shared rules for **Deckbound**.

The engine is pure TypeScript. It has no DOM, no React, and no Node runtime dependencies, so the web client and the replay validator run exactly the same code.

## Project

- [Documentation](https://github.com/hearty22/deckbound-docs)
- [Web client](https://github.com/hearty22/deckbound)
- [API](https://github.com/hearty22/deckbound-api)

## Install

The package is consumed directly from GitHub, pinned by tag:

```json
{
  "dependencies": {
    "@hearty22/deckbound-engine": "github:hearty22/deckbound-engine#v0.1.0"
  }
}
```

`dist/` is committed so consumers do not need a build step. pnpm 12 blocks `prepare` scripts on git dependencies.

## Usage

```ts
import { createRng, createStandardDeck, evaluateHand, scoreHand } from "@hearty22/deckbound-engine";

const rng = createRng("run-42");
const deck = rng.shuffle(createStandardDeck());
const hand = deck.slice(0, 5);

const result = evaluateHand(hand);
const score = scoreHand(result, { weakSuit: "spades" });

console.log(result.rank); // "pair"
console.log(score.damage);
```

## API

### Cards

- `createStandardDeck()` returns a stable 52-card deck.
- `rankValue(rank)` maps ranks to 2–14, with ace high.
- `cardChips(card)` returns chip value, including `bonusChips`.

### Poker

- `evaluateHand(cards)` accepts exactly five cards.
- Returns `{ rank, scoringCards, baseChips }`.
- Handles high card through straight flush, including the A-2-3-4-5 wheel.
- `handRankValue(rank)` gives relative strength.

### Scoring

- `scoreHand(hand, { weakSuit, relics })`.
- Damage is `(base chips + card chips + relic chips) × mult`.
- Each scoring card of the weak suit adds `+1` multiplier.
- Relics add flat chips or multiplier.

### RNG

- `createRng(seed)` returns `{ next, int, pick, shuffle }`.
- Same seed, same sequence. Safe for replay validation.

## Design

Deckbound is a poker roguelite where the deck is also your life. Enemy attacks discard cards from the deck, and each enemy has a weak suit. The engine owns the rules; the UI only renders state and events.

## Scripts

```bash
pnpm install
pnpm format
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## License

MIT.
