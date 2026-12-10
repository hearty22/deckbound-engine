# Changelog

## 0.8.0

- Replaced the fixed nine-row act with a random map: 7-10 layers, 1-3 rooms per layer, weighted room types and random connections.
- Every act guarantees at least one shop, one rest and one event, and every path reaches the boss.
- Enemy rank now scales with depth instead of a fixed row.
- Reworked the eight events so no option is strictly better, and added six new casino events.
- The armor event effect now clamps at zero.
- `ENGINE_VERSION` is `0.8.0`; runs from `0.7.0` stay in history but leave the leaderboard.
- The engine now has 98 tests.

## 0.7.0

- Replaced poker hand evaluation with a blackjack round: player hand vs dealer upcard and hole card.
- Added `hit`, `stand`, `double`, `mulligan` and `deal` actions.
- Added `handValue`, `isBust`, `isNaturalBlackjack`, `dealerShouldHit` and `rollCriticalMultiplier`.
- Damage is now `(hand total + weak suit + relics) × bet × stake × crit`.
- The player deck is both the shoe and the life bar; the house plays from its own shoe.
- Natural 21 pays a random critical multiplier, deterministic for the run seed.
- Rounds resolve before the next deal, so the table shows the dealer reveal.
- Default combat is 6 rounds with 2 mulligans; the stake scales with the act.
- `ENGINE_VERSION` is `0.7.0`; poker runs from `0.6.0` stay in history but leave the leaderboard.
- The engine now has 97 tests.

## 0.4.0

- Added `RunLog`, `RunAction` and `replayRun`.
- Added `scoreRun` for leaderboard scoring.
- Added `ENGINE_VERSION` to identify rule changes.
- Added 6 replay tests. The engine now has 75 tests.
- Removed Playwright artifacts from the package repository.

## 0.3.0

- Added shops with cards, relics and healing.
- Added post-combat reward choices and the option to skip them.
- Added rest rooms with a one-time heal.
- Added current chips and total chips earned.
- Added relic pool and relic pricing.
- Tuned the act one enemy HP and attack values.
- Added 8 tests for shops, rewards and rest. The engine now has 69 tests.

## 0.2.0

- Added the 20-card starter deck (`createStarterDeck`).
- Added the combat engine: deck as life, enemy attacks, hands, discards, retreat and events.
- Added run state: rooms, enemies, rewards and room advancement.
- Added act one content: five enemies, one boss and eight rooms.
- Generalized poker evaluation to accept one to five cards.
- Added 27 tests for combat, run state and partial hands.

## 0.1.0

- Standard 52-card deck, seeded RNG, poker evaluation and scoring.
- Weak-suit multiplier and relic bonuses.
