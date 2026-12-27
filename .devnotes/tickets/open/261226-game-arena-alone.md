---
title: The arena without opponents, in place of Play
status: open
track: game
created: 2026-12-26
updated: 2026-12-26
---

Play was a game of its own: one round, and rocks that came in waves around the ship. The arena on the whole globe is the better game, so
Play is now the arena with 0 opponents. How it goes is in
[how the game is put together](../../../apps/hexagonoids/docs/structure.md#alone-in-the-arena), and the rocks are in
[the engine's docs](../../../packages/hexagonoids-engine/docs/rocks.md#alone-with-the-rocks).

## Decisions

- **The menu has no Play.** It is Arena, Overseer, High scores and Settings. What was chosen last stays chosen, so two presses start the
  same game again.
- **Population is grey without opponents,** and not gone. Otherwise the rows below would jump when one goes from 0 to 1.
- **More rocks for each minute, and not faster ones.** The world gets hard by itself, and one can see it. Each minute brings as
  much again as there was at the start, so the levels stay apart. One number sets the pace for all of them, `ALONE_ROCK_GROWTH`.
- **Each round begins at the start again.** While it counts down, the newest rocks go away where nobody looks.
- **The earlier rounds stand where the opponents stand** in other games. In the first round there is nothing.
- **The camera pulls back** after a crash, until the whole globe is in the picture, and comes down again for the next round.
- **The last round goes straight to the result.** The board would say the same first, and one screen is enough.
- **What there is to beat:** the total so far and the best game are one line on the board. The result says how good the best game is, or was.
- **Two lists of high scores,** alone and with opponents. Old scores of Play are not kept.
- **The title has the rocks of a globe,** and they are those of the last game.
- **Training alone and observe mode** fly in this game now, too.

## Done when

- [x] 0 opponents, three rounds, the board, the camera, the result and the high scores, with tests.
- [x] Nothing of the old game is left: waves, their numbers, their texts.
- [x] A round of the rule-based pilot is measured for each level.
- [ ] The owner has played it, and says if the pace is right.

## Log

- 2026-12-26: a quicker pace, because three rounds of 370 s are long for a game that one starts in between. On Medium a round of the
  rule-based pilot takes 230 s now, on Low 311 s, on High 149 s and on Max 117 s. It works on every world.
- 2026-12-26: filed and built. On Medium a round of the rule-based pilot takes 370 s. The old Play took 476 s, but it was one round and
  not three.
