# Experiment: the game on Babylon Lite

**To be removed.** The site does not use this folder. It shows that Babylon Lite can draw the same
picture as the game does today, and it is where the phases of the
[Babylon Lite project](../../../../../.devnotes/projects/01-babylon-lite/README.md) start from.

| File                                                                                      | What                                                                 |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [`components/hexagonoids/render`](../../components/hexagonoids/render)                    | the renderer. **Not part of the experiment: it stays**               |
| [`components/hexagonoids/frame`](../../components/hexagonoids/frame)                      | works out each picture. **Not part of the experiment: it stays**     |
| `LiteGame.tsx`, `lite.*`                                                                  | a page with Play, or with an arena (`?opponents=10`), on Babylon Lite |
| `today.*`                                                                                 | a page with today's game, to measure against                         |
| `Shadow.tsx`                                                                              | runs the new frame inside today's game, and compares the two         |
| `both.*`                                                                                  | today's game and the new picture of the same moment, on two canvases |
| `vite.config.ts`                                                                          | builds the three pages, outside the site                             |
| [`test/experiments/babylonLite.test.tsx`](../../../test/experiments/babylonLite.test.tsx) | plays Play, an arena and observe mode with `Shadow.tsx`              |

`lite.html` leaves out the menus, sound, observe mode and spawn debug. `both.html` has them, because it is
today's game: `both.html#new` shows the new canvas in place of today's, and `?mode=observe` starts observe mode.
