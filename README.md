# Deckbound Engine

[![CI](https://github.com/hearty22/deckbound-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/hearty22/deckbound-engine/actions/workflows/ci.yml)

Deterministic poker roguelite engine: cards, hand evaluation, scoring, and the shared rules for **Deckbound**.

The engine is pure TypeScript. It has no DOM, no React, and no Node runtime dependencies, so the web client and the replay validator run exactly the same code.

## Project

- [Playable demo](https://deckbound-game.vercel.app)
- [Documentation](https://github.com/hearty22/deckbound-docs)
- [Web client](https://github.com/hearty22/deckbound)
- [API](https://github.com/hearty22/deckbound-api)

## Install

The package is consumed directly from GitHub, pinned by tag:

```json
{
  "dependencies": {
    "@hearty22/deckbound-engine": "github:hearty22/deckbound-engine#v0.6.0"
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

### Combat

- `startCombat({ deck, enemy, seed, relics })`.
- `playHand(state, cardIds)` evaluates one to five cards, damages enemy armor first, applies boss phases and triggers the enemy attack if it survives.
- Player armor absorbs enemy discards before the deck loses cards; armor persists between combats up to 5.
- `discardCards(state, cardIds)` swaps cards without triggering an attack.
- `retreatCombat(state)` ends the combat and keeps the remaining deck.
- `getRemainingDeck(state)` returns the cards that survive the combat.
- Enemy attacks remove cards from the persistent deck. If the deck empties, the combat is lost.

### Run and map

- `createActMap(seed, act)` builds a deterministic 9-row act: Lobby, seven rows of two or three rooms, and a boss.
- `createRun({ seed })` starts an endless run at act 1 with the 24-card starter deck and 2 armor cards.
- `startRoom(run)` starts combat for combat, elite and boss rooms, generates a shop, marks a rest room or opens an event.
- `chooseRoom(run, roomId)` moves to a reachable room when the current room has several exits.
- `playRunHand`, `discardRunCards` and `retreatRun` update the active combat.
- `advanceRoom(run)` completes a shop, rest or resolved event and opens the next choice.
- Winning a boss calls `startNextAct`: the act counter increments, a new map is generated and the run continues.
- `getNextRooms(run)` and `getNextRoomIds(run)` list the exits of the current room.
- `getRunSummary(run)` returns act, armor, status, chips, deck size, relics and current room.

```ts
import { claimReward, createRun, playHand, startRoom } from "@hearty22/deckbound-engine";

const run = createRun({ seed: "run-42" });
const started = startRoom(run);
const combat = started.currentCombat!;
const afterHand = playHand(
  combat,
  combat.hand.map((card) => card.id),
);
const afterReward = afterHand.pendingReward
  ? claimReward(afterHand, afterHand.pendingReward[0]!.id)
  : afterHand;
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

- `EVENTS` contains eight events with two or three options each.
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

A run log records the seed and the ordered actions: enter, choose, play, discard, retreat, buy, rest, event, claim, skip and advance. The engine version identifies the endless ruleset.

### RNG

- `createRng(seed)` returns `{ next, int, pick, shuffle }`.
- Same seed, same sequence. Safe for replay validation.

## Design

Deckbound is a poker roguelite where the deck is also your life. Enemy attacks discard cards from the deck, and each enemy has a weak suit. The act is a branching map of rooms and events. The engine owns the rules and the deterministic map; the UI only renders state and events.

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
