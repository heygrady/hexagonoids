---
title: The arena has options, a scoreboard and rounds, and its pilots learn when they die
status: open
track: game
created: 2026-12-26
updated: 2026-12-26
---

The first track of [a living world](../../projects/04-living-world/README.md#1-the-arena-options-and-learning-on-death). How it
works is in [how the game is put together](../../../apps/hexagonoids/docs/structure.md#pilots-that-learn).

## Decisions

- **Opponents go around the goals:** hunter, miner, generalist, hunter. So one opponent alone is a hunter, and only hunters learn then.
- **A pause teaches nothing.** The game stands still, so the four seconds do too. Otherwise one long pause would be the best
  training there is.
- **A generation begins only if it should be done before the ship is back,** but there is always one after each death.
- **The corner counts only pilots that fly.** With one opponent it shows the generations of the hunters.
- **Fresh keeps its last numbers on the screen** after a game, until the next one starts.

## Done when

- [x] The arena's screen has 1 to 10 opponents, three words for the rocks, and Current, Heroes and Fresh.
- [x] A population learns only while one of its ships is away.
- [x] Heroes are picked by new games, and not by their training score.
- [ ] It is measured how many generations fit into a death, and how fast pilots get better like this.
- [ ] The scores of all opponents are on the screen, and a game has three rounds.
- [ ] The owner has played it.

## Log

- 2026-12-26: filed. The options and learning on death are built.
