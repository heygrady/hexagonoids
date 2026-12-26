---
title: Draw the game with Babylon Lite
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

Phase 6 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

The one large step. The canvas component makes the new renderer and runs the new frame. All that drew the
game with Babylon.js is deleted in the same change. There is no switch between the two.

**What is ready.** `createRenderer` in `render/` draws lists, and `createFrame` in `frame/` fills them. `LiteGame.tsx` in
the experiment puts the two together. For each picture: tick the engine, `resize(frame.view, …)`,
`frame.fill(renderer.lists)`, then `renderer.commit(frame.view.rotation, frame.spot)`.

- `frame.hooks` are the four hooks that `EngineGameLoop` sets today.
- Call `frame.startGame()` wherever `moveCameraToShip` is called today: Play, the arena, and each new game of
  observe mode. The clock alone does not say that a game started, because before the first agent it stands at 0.
- Spawn debug calls `frame.mark(spawnMarkers(engine.state))`.
- `resize` also fits the box that decides what is drawn. From reading the code, today's box keeps the size that it
  had at the start. So after a change of the window's size the new game can light other cells near an edge. It is better,
  not a fault.

**One component for the canvas,** in place of `SceneCanvas`. It keeps today's rules: draw only when 60% of
the canvas is in view, follow the size of the box, and tidy up when it goes. It shows a message when there
is no WebGPU. The words are the owner's to change. Start with: "Hexagonoids needs WebGPU, which this browser
does not have. Try the latest Chrome, Edge, Safari or Firefox." `createRenderer` fails with a
`NoWebGpuError` in that case. It calls `onLost` when the picture stopped and cannot come back: ask to load
the page again.

**One callback for each frame.** The mode gives it a function that moves the game on:

- normal play ticks the engine with the keys, unless paused. In the arena, pilots press the keys of the others;
- the title screen adds waves of rocks, as today;
- observe mode ticks it with the agent's keys;
- spawn debug adds its markers as extra cells.

While paused, draw one frame after a change of size and otherwise stop. The renderer has `stop` for this:
when the frame's callback calls it, that picture is the last one.

**What else reads the scene.** Some menus and the sounds take things from it that the new component has to
offer:

- `sound/useGameSounds.ts` looks at the ship before each picture, for shots and thrust. It also stops the
  thruster when the game is out of view.
- `menu/GameMenu.tsx`, `menu/MenuScreen.tsx`, `menu/GameScreenProvider.tsx` and `menu/useGameKeys.ts` read
  whether the game is in view.
- `menu/GameMenu.tsx` and `modes/ObserveOverlay.tsx` put HTML in the box around the canvas. They find it with
  `useCanvasContainer`.
- The debug setting of `ShipCamera` draws the box that decides what is on screen, as a red wireframe. The new
  renderer cannot. Leave it out, unless somebody uses it.

**The other ships of the arena.** Phase 5 puts them in the frame. Here, keep `ship/shipShapes.ts` and
`ship/lookOf.ts`, and `rock/rockShapes.ts`: they are plain data and a plain function. The builders that made
Babylon.js meshes from them go, and so does `common/toVectors.ts`.

**Delete:** `solid-babylon/`, `sphereArenaCamera/`, the node pools, `NodeRegistry`, `EntityVisualSync`,
`Culling`, `Lights`, `NewLights`, `Globe`, `Cells`, `Ships`, `Rocks`, `Bullets`, `ShipCamera`, `Score`, `UI`,
`common/`, `pool/`, the builders in `ship/`, `rock/` and `bullet/`, the scene store, and their tests.
In `test/render/shapes.test.ts`, the part that compares the shapes with Babylon.js meshes. The tests that compare
the new frame with today's game: `test/frame/sameCrashesAsToday.test.ts` and `test/experiments/`. With them go
`Shadow.tsx`, `both.*` and `today.*` in the experiment, which need today's game. Build the old pages first.
`ShipMarker.tsx` goes on taking the player's outline from `ship/shipShapes.ts`. No number in `constants.ts` changes.

**After:** 5. Nothing else in `components/hexagonoids` should be in flight.
**Files:** most of `apps/hexagonoids/src/components/hexagonoids`, `components/solid-babylon`, their tests,
`apps/hexagonoids/docs`, `package.json`.

**Solid:** components run once. Make the renderer in `onSettled` and return the clean-up from it, and cover
the case where the component goes away while the graphics device is still on its way. A signal says
"starting", "running" or "no WebGPU", and nothing else about the picture is a signal. The frame's callback
runs outside any effect. Reads lag writes until `flush()`, so the callback takes "paused" from a plain
variable that an effect sets. That effect has a compute part and an apply part.

## Done when

- [ ] `apps/hexagonoids` does not import `@babylonjs/core` or `@heygrady/h3-babylon`.
- [ ] `compare.mjs` on the old and the new build, with the same keys, shows only the differences that the
      project lists. The pages in the experiment show how to build both. Pictures go to the owner.
- [ ] The same for an arena with 10 opponents (`GAME=arena`) and observe mode (`GAME=observe`). It compares two builds of
      the whole site, too.
- [ ] Normal play, the arena, pause, menus, high scores, sound, observe mode and spawn debug work in the built site.
- [ ] A browser without WebGPU shows the message and logs no error.
- [ ] `measure.mjs` gives at most 0.6 ms of processor time for each frame on the computer of the project's
      table, and makes no graphics buffers in play.
- [ ] The linter for Solid passes, and no test reports a Solid diagnostic.
- [ ] The owner has played it.

## Log

- 2026-12-25: filed.
- 2026-12-25: added the arena's ships.
- 2026-12-25: phase 5 is done. Added how to use the frame, and what else goes.
