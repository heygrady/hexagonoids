---
title: An exact exam for tic-tac-toe players
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Phase 1 of [strong tic-tac-toe agents](../../projects/02-tictactoe-training/README.md).

Training could not be judged, because nothing said how good an agent really is. Tic-tac-toe is small
enough to follow every game that an opponent could play, so the answer can be exact.

`takeExam` in `packages/tictactoe-environment` gives the chance to lose to a random mover and to a perfect
player. [Its page](../../../packages/tictactoe-environment/docs/exam.md) says how it works. It is for
measuring only, never the score that agents train with.

## Done when

- [x] The exam gives exact numbers for any player, also one that plays at random.
- [x] Tests check it against players whose numbers are known: a perfect one and a random one.
- [x] The numbers of the built-in players are in the package's docs.

## Log

- 2026-12-25: filed and done. Found on the way: `randomAI` is not a random mover. It takes wins, and it loses
  14.7% to a real random mover, where a random mover loses 43.7%.
