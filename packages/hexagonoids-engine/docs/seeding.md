# Seeds and repeatable games

In the engine, the same seed and the same inputs give the same game. Two things make that true.

A game in the browser does not repeat exactly. The app picks each rock's drawn shape at random, and
its crash check uses that shape. The length of each frame also changes from run to run.

## One random number generator

`createGame({ seed })` makes the generator (`rng`), and every engine function that needs chance takes
it as an argument. Nothing in the engine calls `Math.random()`.

In the Solid layer, `engine.rng` is a getter. `engine.reseed(seed, playerId)` swaps the generator
inside, and the next read of `engine.rng` gives the new one. So read it when you need it, and do not
keep a copy.

## Ids that start from zero

Ids such as `rock-12` come from one counter in `src/features/engine/generateId.ts`. **All games in a
process share it.** `resetIdCounter()` sets it back to zero, so do not call it while another live game
still makes ids.

## Reset, restart or restore

| Function          | What it does                            | Clock    | Id counter | Used by                       |
| ----------------- | --------------------------------------- | -------- | ---------- | ----------------------------- |
| `reseedGame`      | clears everything and starts a player   | to zero  | to zero    | `engine.reseed`, observe mode |
| `restartGame`     | clears the board and starts a player    | runs on  | runs on    | the start and end screens     |
| `restoreSnapshot` | makes a new game from a saved situation | as saved | to zero    | training and observe mode     |

`restoreSnapshot` is in `@heygrady/hexagonoids-environment`. The other two are here.

Use `reseedGame` when the run must repeat exactly. A player who presses a key to play again does not
need that.

## Testing it

Call `reseed` twice with the same seed and compare the ship's id. See
`test/engine/player/reseedGame.test.ts` and `test/solid/createReactiveEngine.test.ts`.
