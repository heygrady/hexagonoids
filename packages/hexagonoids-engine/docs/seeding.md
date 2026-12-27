# Seeds and repeatable games

In the engine, the same seed and the same inputs give the same game, to the last bit. Three things make that
true.

A game in the browser does not repeat exactly. The app picks each rock's drawn shape at random, and
its crash check uses that shape. The length of each frame also changes from run to run.

## One random number generator

`createGame({ seed })` makes the generator (`rng`), and every engine function that needs chance takes
it as an argument. Nothing in the engine calls `Math.random()`.

`game.reseed(seed, playerId)` replaces the generator, and the next read of `game.rng` gives the new one. So read it
when you need it, and do not keep a copy.

## Ids that start from zero

Ids such as `rock-12` come from one counter in `src/features/engine/generateId.ts`. **All games in a
process share it.** `resetIdCounter()` sets it back to zero, so do not call it while another live game
still makes ids.

A copy of a game (`copyGame`) remembers how far the counter was. `startFromCopy` moves it at least that far, so no new id is
one that the copy has.

## Sums in a fixed order

`(a + b) + c` and `a + (b + c)` can differ in the last bit, and a minute later that is another game. So the vectors
in `src/features/engine/maths/vectors.ts` keep the order of their sums. They began as a copy of Babylon.js 9.40.0, and
`test/engine/maths/vectors.quantitative.test.ts` holds its exact results.

For a change that must not change the game, `scripts/check-same-game.mjs` plays whole games with the old and the new
build and compares every number.

## Reset or restart

| Function                        | What it does                                     | Clock   | Id counter | Used by                     |
| ------------------------------- | ------------------------------------------------ | ------- | ---------- | --------------------------- |
| `reseedGame`                    | clears everything and starts a player alone      | to zero | to zero    | `game.reseed`, observe mode |
| `startArena`, `startOverseer`   | clear everything and start a player, and pilots  | runs on | runs on    | the menus                   |

Use `reseedGame` when the run must repeat exactly. A player who presses a key to play again does not
need that.

## Testing it

Call `reseed` twice with the same seed and compare the ship's id. See
`test/engine/player/reseedGame.test.ts` and `test/engine/createGame.test.ts`.
