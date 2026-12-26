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
- **The board is a part of the picture,** and not of the page. So the lights colour it like the score, and it needs no dark edge. It
  stands at the top right, as far from the edge and as high as the score at the left. Lines that are away have 75% of the
  brightness of the others: with 55% they were hard to read on a lit cell.
- **Four seconds without keys after the last crash.** One second was too short: people still press thrust and fire, and that skipped
  the result. The same lock holds for the rows and letters after the last round, and after a game of Play.
- **Fresh keeps its last numbers on the screen** after a game, until the next one starts.

## Done when

- [x] The arena's screen has 1 to 10 opponents, three words for the rocks, and Current, Heroes and Fresh.
- [x] A population learns only while one of its ships is away.
- [x] Heroes are picked by new games, and not by their training score.
- [ ] It is measured how many generations fit into a death, and how fast pilots get better like this.
- [x] The scores of all opponents are on the screen, and a game has three rounds.
- [ ] The owner has played it.

## Log

- 2026-12-26: filed. The options and learning on death are built.
- 2026-12-26: the board moved into the picture, to the top right. High went from 48 to 80 large rocks.
