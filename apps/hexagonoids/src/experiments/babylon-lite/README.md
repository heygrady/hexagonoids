# Experiment: the game on Babylon Lite

**To be removed.** The site does not use this folder. It shows that Babylon Lite can draw the same
picture as the game does today, and it is where the phases of the
[Babylon Lite project](../../../../../.devnotes/projects/01-babylon-lite/README.md) start from.

| File                                                                                    | What                                                            |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| [`components/hexagonoids/render`](../../components/hexagonoids/render)                  | the renderer. **Not part of the experiment: it stays**          |
| `game.ts`                                                                               | one frame: move the game on, then fill the lists that are drawn |
| `view.ts`, `cells.ts`, `effects.ts`, `collision.ts`                                     | the parts of a frame, as plain data                             |
| `maths.ts`                                                                              | the vector maths that the engine needs, without Babylon.js      |
| `LiteGame.tsx`                                                                          | the Solid component around it                                   |
| `today.*`, `lite.*`, `vite.config.ts`                                                   | two pages, to compare today's game with this one                |
| [`test/experiments/babylonLite.test.ts`](../../../test/experiments/babylonLite.test.ts) | tests that need no graphics card                                |

It leaves out the menus, sound, observe mode and spawn debug. `collision.ts` is the crash check that the game
had when the experiment was made. The game's own has been corrected since, so do not copy this one.
