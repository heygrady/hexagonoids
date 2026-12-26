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
- Follow today's code for time: effects and the camera run on game time (`engine/gameTimer.ts`), so they stop
  in a pause.
- Copy the crash check from `collision/`, not from the experiment, which has an old one. A test compares the
  two on thousands of places. Commit `f2e26dd` has such a test for the old check, in
  `test/experiments/babylonLite.test.ts`.
- A game starts with the camera right above the ship, as `ship/moveCameraToShip.ts` does it.
- Pick a shape for each rock when it is first seen. The experiment copies today's pool, for the comparison
  only.
- Keep the camera one frame behind, and a new ship at the top of the globe for its first frame. Say why in
  a comment.
- Fill the list `markers` for spawn debug. The renderer draws it in red.

## The other ships of the arena

The experiment is older than the arena and draws one kind of ship. Opponents fly seven more. They are in
`ship/shipShapes.ts`, and `ship/lookOf.ts` says who flies which. What each ship needs:

| What           | Today                                                                        | In the frame                                                  |
| -------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Outline, holes | `SHIP_SHAPES[look]`                                                          | one shape for each look                                       |
| Wreckage       | `pieces`: one for each edge, 5 to 9 for each opponent, 3 for the player      | one shape for each piece, 55 in all                           |
| Flame          | the same flame for all, moved by `flameShift`                                | the shape `tail`, moved `flameShift * SHIP_SCALE` to the nose |
| Hit checks     | the outline of each ship: ship and rock, ship and ship, bullet and ship      | the same three, from the look and not from a mesh             |
| Lives          | always the player's ship                                                     | the same                                                      |

**The renderer can draw them as it is.** It draws whatever is in `SHAPES`. A trial put all 8 ships and 55 pieces
in there: the scene took no longer to make (16 ms with and without), and a frame with every one of them on
screen took 0.07 ms. An empty list is not drawn. Three things are missing around it:

- **One source for the shapes.** `render/outlines.ts` has a copy of the player's ship. Make `ship/shipShapes.ts` plain
  pairs of numbers instead of `Vector2`, and let the Babylon.js builders turn them into vectors until phase 6.
  Then `render/shapes.ts` makes a shape for each ship and each piece from it, and the copy goes away.
- **More room for bullets.** `ROOM.shape` is 256, enough for one ship. Eleven ships can fire 77 bullets, and their
  hits can leave about 400 sparks. Give the bullets a list of their own with 512 places. What does not fit
  is left out without a word.
- **Less room for pieces.** 256 places for each of 55 pieces would be 0.9 MB. No more than 2 of the same opponent
  fly at once, so 16 places are plenty.

Remember the look of each ship by its id. `lookOf` takes the player's name apart, which is too much for every
ship in every frame. An explosion needs the look after the ship is gone.

**After:** phase 2 (maths). Phase 3 (the lists) and the menus (time) are done. **Files:** new files in `frame/`
and `test/frame/`; `ship/shipShapes.ts` and what imports it; `render/outlines.ts`, `shapes.ts` and `instances.ts`.

**Solid:** none of it is Solid code. The frame reads engine state directly and writes to arrays. It never
reads or writes a signal.

## Done when

- [ ] No file in `frame/` imports `solid-js`, `@babylonjs/core` or `@babylonjs/lite`.
- [ ] A test plays 20 seconds in Node and fills every list with sound numbers. Another does so in an arena with
      10 opponents, and no list runs full.
- [ ] The crash check gives the same answer as today's in at least 6,000 places near a rock, for the player's
      ship. It also does for every opponent's ship, near a rock, another ship and a bullet.
- [ ] Each ship breaks into its own pieces, and its flame starts at its stern.
- [ ] Tests cover the edge of the screen, the camera after a new ship, cells that fade, and a pause.

## Log

- 2026-12-25: filed.
- 2026-12-25: added the arena's ships, after a trial with the renderer.
