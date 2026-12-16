<div align="center">

# Deckbound Engine

**Deterministic blackjack roguelite engine: cards, hands, scoring and the shared rules behind Deckbound.**

[![CI](https://github.com/hearty22/deckbound-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/hearty22/deckbound-engine/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-pure-3178c6?logo=typescript&logoColor=white)](package.json)
[![Engine](https://img.shields.io/badge/version-v0.8.0-1f4f46)](https://github.com/hearty22/deckbound-engine/releases)

[Playable demo](https://deckbound-game.vercel.app) · [Case study](https://escalantefacundo-portfolio.vercel.app/en/proyectos/deckbound) · [Web client](https://github.com/hearty22/deckbound) · [API](https://github.com/hearty22/deckbound-api) · [Docs](https://github.com/hearty22/deckbound-docs)

</div>

The engine is pure TypeScript. It has no DOM, no React and no Node runtime dependencies, so the web client and the replay validator execute exactly the same code. The same seed and the same action log always produce the same run — that is what makes server-side replay validation possible.

## Ecosystem

| Repository                                                     | Role                                                                   |
| -------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [`deckbound`](https://github.com/hearty22/deckbound)           | React + Vite web client with a 3D stage                                |
| [`deckbound-api`](https://github.com/hearty22/deckbound-api)   | Fastify + Postgres API for sessions, replay validation and leaderboard |
| [`deckbound-docs`](https://github.com/hearty22/deckbound-docs) | Game design, architecture, roadmap and ADRs                            |

## Install

The package is consumed directly from GitHub, pinned by tag:

```json
{
  "dependencies": {
    "@hearty22/deckbound-engine": "github:hearty22/deckbound-engine#v0.8.0"
  }
}
```

`dist/` is committed so consumers do not need a build step. pnpm 12 blocks `prepare` scripts on git dependencies.

## Usage

```ts
import {
  ENEMIES,
  createStarterDeck,
  handValue,
  scoreBlackjackHand,
  startCombat,
} from "@hearty22/deckbound-engine";

const combat = startCombat({
  deck: createStarterDeck(),
  enemy: ENEMIES.intern!,
  seed: "run-42",
  stake: 5,
});
const hand = handValue(combat.hand);
const score = scoreBlackjackHand(combat.hand, {
  weakSuit: combat.enemy.weakSuit,
  stake: combat.stake,
});

console.log(hand.total);
console.log(score.damage);
```

## API

### Cards

- `createStandardDeck()` returns a stable 52-card deck.
- `rankValue(rank)` maps ranks to 2–14, with ace high.
- `cardValue(card)` returns blackjack points, including `bonusChips`.

### Blackjack

- `handValue(cards)` returns `{ total, soft }`; aces count as eleven only when that does not bust.
- `isBust(cards)` and `isNaturalBlackjack(cards)` cover the two round-ending states.
- `dealerShouldHit(cards)` makes the house hit below 17 and stand on every 17.
- `rollCriticalMultiplier(seed)` returns the deterministic 1.5–3.0 critical for a natural 21.

### Scoring

- `scoreBlackjackHand(cards, { weakSuit, relics, bet, stake, critMultiplier })`.
- Chips are the hand total, plus two per weak-suit card, plus relic chips.
- The multiplier is `(bet + relic mult) × stake × crit`.
- Damage is `chips × multiplier`, rounded to an integer.

### Combat

- `startCombat({ deck, enemy, seed, relics, stake })` deals two player cards, one dealer upcard and one hole card. The player shoe is the run deck; the house plays from its own shoe.
- `hit(state)` draws a card. `stand(state)` reveals the hole and lets the dealer play. `double(state)` doubles the bet, draws one card and stands.
- `mulligan(state)` swaps the first two cards, twice per combat.
- A natural 21 pays a random critical multiplier derived from the seed.
- Winning a round damages enemy armor first, then HP, and applies boss phases.
- Losing a round triggers the dealer attack: armor absorbs it, then cards leave the persistent deck.
- `nextRound(state)` folds the resolved table and deals again only when the player asks.
- `retreatCombat(state)` ends the combat and keeps the remaining deck.
- `getRemainingDeck(state)` returns the cards that survive the combat.
- If the deck empties, the combat is lost. If the rounds run out, the combat is retreated.

### Run and map

- `createActMap(seed, act)` builds a deterministic act with 7-10 layers and 1-3 rooms per layer. Every act guarantees a shop, a rest and an event, and every path reaches the boss.
- `createRun({ seed })` starts an endless run at act 1 with the 24-card starter deck and 2 armor cards.
- `startRoom(run)` starts combat for combat, elite and boss rooms, generates a shop, marks a rest room or opens an event.
- `chooseRoom(run, roomId)` moves to a reachable room when the current room has several exits.
- `hitRun`, `standRun`, `doubleRun`, `mulliganRun`, `nextRoundRun` and `retreatRun` update the active combat.
- `advanceRoom(run)` completes a shop, rest or resolved event and opens the next choice.
- Winning a boss calls `startNextAct`: the act counter increments, a new map is generated and the run continues.
- `getNextRooms(run)` and `getNextRoomIds(run)` list the exits of the current room.
- `getRunSummary(run)` returns act, armor, status, chips, deck size, relics and current room.

```ts
import { claimReward, createRun, startRoom, standRun } from "@hearty22/deckbound-engine";

const run = createRun({ seed: "run-42" });
const started = startRoom(run);
const afterRound = standRun(started);
const afterReward = afterRound.pendingReward
  ? claimReward(afterRound, afterRound.pendingReward[0]!.id)
  : afterRound;
```

### Enemies and bosses

- Enemies are grouped by rank: `rank1`, `rank2`, `rank3`, `elite` and `boss`.
- `ENEMY_POOLS` lists the candidates for each rank.
- `createBoss(seed, act)` generates a deterministic boss with an archetype, modifiers and three phases.
- Boss modifiers: armored, enraged, taxing, regenerating, shuffler, suit-shift and greedy.
- Bosses scale HP and attack with the act.
- Map generation draws regular enemies deterministically from the pool using the run seed.
- `getEnemy(id)` returns one enemy; `enemiesForRank(rank)` returns the pool.

### Events

- `EVENTS` contains fourteen events with two or three options each. Every option trades a different resource: chips, deck cards, armor or relics.
- `getEvent(id)` returns an event.
- `chooseEventOption(run, optionId)` applies chips, deck, relic or no-op effects and records the outcome.
- Paid options declare `requiresChips`.
- Event effects are recalculated during replay from the seed, room and option.

### Shop

- `generateShop(run)` returns two cards, one relic and one heal.
- `buyShopItem(run, itemId)` deducts chips, adds the card or relic, or heals three cards.
- Shops are deterministic from the run seed and room index.

### Rewards

- Winning a non-boss combat adds chips and sets `pendingReward` to three cards.
- `claimReward(run, rewardId)` adds a card to the deck and advances.
- `skipReward(run)` advances without adding a card.
- Boss wins complete the run without a card reward.

### Rest

- `useRest(run)` adds three cards to the deck once per rest room.
- `restUsed` tracks whether the current rest room was used.

### Replay

- `ENGINE_VERSION` identifies the rules version. The client sends it with each run.
- `replayRun(log)` applies a `RunLog` and returns the same terminal state the client produced.
- `scoreRun(run)` computes the leaderboard score from a terminal run.
- The API uses replay to reject runs whose claimed score does not match the engine.

A run log records the seed and the ordered actions: enter, choose, hit, stand, double, mulligan, deal, retreat, buy, rest, event, claim, skip and advance. The engine version identifies the endless ruleset.

### RNG

- `createRng(seed)` returns `{ next, int, pick, shuffle }`.
- Same seed, same sequence. Safe for replay validation.

## Design

Deckbound is a blackjack roguelite where the deck is both your life and your shoe. Every card you draw comes from the same 24-card deck that enemy attacks discard from, so asking for one more card is asking to survive one more round. Each enemy has a weak suit that pays extra chips. The act is a random branching map of rooms and events, with one layer of fog ahead of the player. The engine owns the rules and the deterministic map; the UI only renders state and events.

## Scripts

```bash
pnpm install
pnpm format
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Related links

- [Deckbound case study](https://escalantefacundo-portfolio.vercel.app/en/proyectos/deckbound)
- [Playable demo](https://deckbound-game.vercel.app)
- [Documentation](https://github.com/hearty22/deckbound-docs)

## License

MIT.
