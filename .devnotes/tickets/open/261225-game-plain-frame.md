---
title: Work out each frame as plain data, not used yet
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

Phase 5 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

Everything the game works out from Babylon nodes today, as plain functions on engine state: where the camera
is, what is on screen, which cells are lit, the sparks and the wreckage, the colour of the light, the score
and the crash check. One function moves it on and fills the renderer's lists.

The lists are in `render/instances.ts`: `emptyLists`, `addInstance`, `addCell` and `addTriangles`.
Start from `game.ts`, `view.ts`, `cells.ts`, `effects.ts` and `collision.ts` in the experiment. Put them in
`apps/hexagonoids/src/components/hexagonoids/frame/`. The site does not import any of this until phase 6.

What to change from the experiment:

- Do not make the engine or tick it here. Take the engine and the milliseconds that passed. Normal play,
  observe mode and spawn debug each decide when the game moves.
- Follow the menus' code for time: effects and the camera run on game time, so they stop in a pause.
- Copy the crash check from `main` as it is then. `fix/physics-bugs` rewrites it, and the experiment has the
  old one. A test compares the two on thousands of places. Commit `f2e26dd` has such a test for the old
  check, in `test/experiments/babylonLite.test.ts`.
- A game starts with the camera right above the ship, as `ship/moveCameraToShip.ts` does it on
  `feat/complete-game`.
- Pick a shape for each rock when it is first seen. The experiment copies today's pool, for the comparison
  only.
- Keep the camera one frame behind, and a new ship at the top of the globe for its first frame. Say why in
  a comment.
- Fill the list `markers` for spawn debug. The renderer draws it in red.

**After:** phase 2 (maths), phase 3 (the lists) and `feat/menus` (time). **Files:** new files in `frame/` and
`test/frame/`.

**Solid:** none of it is Solid code. The frame reads engine state directly and writes to arrays. It never
reads or writes a signal.

## Done when

- [ ] No file in `frame/` imports `solid-js`, `@babylonjs/core` or `@babylonjs/lite`.
- [ ] A test plays 20 seconds in Node and fills every list with sound numbers.
- [ ] The crash check gives the same answer as the one on `main` in at least 6,000 places near a rock.
- [ ] Tests cover the edge of the screen, the camera after a new ship, cells that fade, and a pause.

## Log

- 2026-12-25: filed.
