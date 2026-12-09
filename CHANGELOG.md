# Changelog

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
