# Move the game to Babylon Lite

**Question:** can the game leave Babylon.js 9 for Babylon Lite, look the same, and get lighter?
**Answer:** yes. The game draws the same picture with a third of the code and half the work for each frame. The switch
is built, and waits for the owner to play it. Two small phases are left.

Babylon Lite (`@babylonjs/lite`) is a second engine from the Babylon.js team. It draws with WebGPU only.
It has functions and plain data in place of classes, and a page downloads only the parts it uses.

## Done means

- The site draws the game with Babylon Lite, and it looks and feels as it does today.
- Nothing in the repo depends on `@babylonjs/core`. Training does not load a 3D engine.
- The home page downloads less than 250 kB of JavaScript (gzip), not counting sound. It was 1073 kB, and phase 1
  made it 590 kB.
- A browser without WebGPU gets a plain message.
- `packages/h3-babylon` is gone.

## Measurements

The same game, frame by frame, at 1280 by 720, on one busy Apple computer. The middle of seven runs, with
the lowest and highest in brackets. The pages took turns.

| What                                              | Babylon.js 9        | Babylon Lite        |
| ------------------------------------------------- | ------------------- | ------------------- |
| JavaScript, raw                                   | 2162 kB             | 411 kB              |
| JavaScript, gzip                                  | 562 kB              | 137 kB              |
| First picture after opening the page              | 146 ms (141 to 198) | 55 ms (53 to 59)    |
| Processor time until the first picture            | 113 ms (108 to 113) | 36 ms (35 to 38)    |
| Processor time for each frame, whole page         | 0.86 ms (0.85–0.87) | 0.40 ms (0.38–0.41) |
| One frame of the game, middle                     | 0.6 ms (0.6–0.6)    | 0.2 ms (0.2–0.3)    |
| One frame of the game, slowest 1 in 100           | 2.0 ms (1.8–2.4)    | 0.5 ms (0.4–1.3)    |
| Memory in use after a clean-up                    | 14.7 MB             | 3.7 MB              |
| Draw calls for each frame                         | 27.5                | 9.9                 |
| New graphics buffers each second                  | 54                  | 0                   |

The times are from the experiment. The sizes, draw calls and buffers are from the renderer of phase 3. Seven
more runs with that renderer, on a busier computer, were slower for both pages: 1.91 ms (0.79–2.36) and
1.09 ms (0.36–1.19) for each frame of the whole page.

Phase 5 measured whole games again, six runs each. Its page with Babylon Lite works out each picture with the new
frame. An arena has 10 opponents.

| Processor time for each frame, whole page | Babylon.js 9        | Babylon Lite        |
| ----------------------------------------- | ------------------- | ------------------- |
| Play                                      | 1.09 ms (0.95–1.10) | 0.39 ms (0.38–0.41) |
| Arena                                     | 1.11 ms (1.06–1.16) | 0.52 ms (0.50–0.54) |

Two things flattered Lite a little in the tables above. The page with Babylon.js also held observe mode, the menus and
the sound. The Lite page had none of them. Phase 6 measured the whole site before and after the switch, so both have
everything:

| What                                        | Before the switch    | After               |
| ------------------------------------------- | -------------------- | ------------------- |
| JavaScript, gzip, without sound             | 603 kB               | 223 kB              |
| JavaScript, raw, without sound              | 2239 kB              | 659 kB              |
| First picture after opening the page        | 139 ms (129 to 192)  | 75 ms (72 to 90)    |
| Processor time until the first picture      | 116 ms (114 to 118)  | 58 ms (56 to 59)    |
| Processor time for each frame, Play         | 1.11 ms (1.04–1.12)  | 0.60 ms (0.57–0.61) |
| Processor time for each frame, arena        | 1.13 ms (1.11–1.20)  | 0.54 ms (0.52–0.57) |
| Processor time for each frame, observe mode | 1.57 ms (1.53–1.63)  | 0.94 ms (0.94–0.96) |
| Memory in use after a clean-up, Play        | 19.8 MB              | 10.7 MB             |
| Draw calls for each frame, Play             | 31.4                 | 10.7                |
| New graphics buffers each second, Play      | 65                   | 0                   |
| Pictures in a pause                         | as many as in a game | none                |

Seven runs of the loading, six of each game and three of observe mode.

Of the 0.60 ms in Play, the sound takes about 0.14. Time on the graphics card was not measured.

Before this project the home page downloaded 2862 kB (1073 kB gzip) in 50 files. About 1640 kB of it was
Babylon.js. Another 486 kB of the gzip size was training data that a player never uses. Phase 1 took
that out.

`measure.mjs` and `compare.mjs` in this folder make these numbers. They play the same keys and the same
random numbers on both pages.

## Does it look the same

Yes, but for the points below. Ships, rocks, bullets, the globe and the edges of every line match. The
pictures were compared pixel by pixel at five moments of one game, on a normal and on a sharp screen.

1. **Lit cells are a touch brighter**, by 1.5, 2 and 4 levels of red, green and blue out of 255. The two
   engines store a different alpha when a see-through shape is drawn, so a little more of the page's
   background shows through. Lite has no setting for it. It cannot be seen without a tool.
2. **The score has one colour.** The score used to be sometimes white, and sometimes it took the
   colour of the ship's latitude. It was tinted for 46% and 60% of two games. This was a fault: many calls
   to `dispose(false, true)` threw away the material that everything shares. Ships and rocks were tinted
   until the first game started, and white from then on. Fixed on 2026-12-25, with a white material for all.

Phase 5 took this further. It ran the new frame inside the game of that time, and compared every number of 17,000 pictures of
Play, an arena with 10 opponents and observe mode. Places, cells, the light and all crash checks are the same. The
camera is at most 0.0004 degrees off; in the experiment it was 0.1 degrees. In 3 pictures of each 6,000, a thing
right at the edge of what is drawn goes one picture earlier. A tall, narrow window has about 100 such pictures.

Phase 6 compared the whole site before and after the switch: Play, an arena with 10 opponents, observe mode and spawn
debug, 14 pictures. Outside the lit cells, one pixel in 100,000 differs by more than 8 levels out of 255. The same holds
for a window that changes its size during a game, down to that of a phone.

For that, chance had to play no part. Every rock got the same shape in both builds, and the new game got the camera of
the old one after each picture. Babylon.js rounds the numbers of its nodes to 32 bits, and the new game does not. So the
two cameras drift apart, by a seventh of a pixel after four seconds. Nobody can see that. But a new ship appears under
the camera, so without this step two arena games are no longer the same after the first crash.

**One difference is on purpose**, and came after that comparison. The old game hid a rock once its middle was a little
way out of the picture, even if a part of it was still to be seen in a corner. Now a rock, a ship, a bullet or a lit cell
is drawn as long as any part of it can be seen. In an arena with 10 opponents, a rock was missing in 1.2% of the
pictures, and on a canvas as narrow as a phone in 4.8%. It was up to 93 pixels inside the picture. Now none is. It costs
about 0.002 ms for each picture in Play and 0.015 ms in the arena, and about 2% more rocks, ships and bullets.

Facts about the old picture that the new game keeps:

- The last picture decides much of the next one: where the ship was for the camera, what is too far from the
  screen, the colour of the light, and which cells light up. At the start of a game the last picture is the
  title's, so the camera starts about 7 pixels off the ship.
- Not a fact, though it was in this list before: new things do not appear one frame late. Only the first picture
  of a page and the first of a game have that, because the old pools of nodes were one picture behind.
- The game draws one pixel for each CSS pixel, also on a sharp screen. Lite needs
  `maxDevicePixelRatio: 1` to do the same.
- The camera and the score share a shift of 0.001 along z.
- An invisible sphere and an invisible plane were blended over the whole screen. The new game leaves them out.

## What changes, and to what

| Before                                                      | With Lite                                             | Work     |
| ----------------------------------------------------------- | ----------------------------------------------------- | -------- |
| `Vector3`, `Quaternion` in the engine                       | the engine's own small maths module                   | done     |
| `scene.pick` and a bounding box, to hide what is off screen | plain maths (`frame/view.ts`)                         | done     |
| `TransformNode` trees for each ship, rock, bullet, camera   | matrices written from engine state                    | done     |
| `CreatePolyhedron`, a mesh and a material for each cell     | one mesh of one triangle, copied for every cell       | done     |
| Sparks and wreckage as nodes with callbacks                 | plain records that the frame moves                    | done     |
| The crash check on mesh matrices                            | the same check from engine state                      | done     |
| `onBeforeRenderObservable`, many listeners                  | one callback for each frame                           | done     |
| Observe mode's words, with `CreateText`                     | words on the page, drawn like the menus               | done     |
| `InstancedMesh` for ships, rocks, bullets                   | thin instances: one matrix each                       | done     |
| `PolygonMeshBuilder`, `CreateDisc`                          | `createMeshFromData` with triangles from `earcut`     | done     |
| `CreateText` for the score                                  | the same letters as triangles, a thin instance each   | done     |
| `FreeCamera` at the end of a chain of nodes                 | `createBankedFreeCamera`, placed each frame           | done     |
| `SpotLight`, `DirectionalLight`, `StandardMaterial`         | functions of the same name, with the same maths       | done     |
| `runRenderLoop`, `NullEngine`                               | `startEngine` and `stopEngine`; tests need no engine  | done     |
| A choice of WebGPU or WebGL                                 | WebGPU, or a message                                  | done     |

**Used by nothing, so deleted and not ported:** the files in
[261225-repo-unused-files](../../tickets/closed/261225-repo-unused-files.md).

**The old set-up for Babylon as browser modules.** Lite makes these unnecessary: the deep import paths,
the two imports for their side effects (`Meshes/instancedMesh` and `Culling/ray`), and the late
`import()` of the two engines. Lite has one entry point, and the bundler drops what is not used. It still
needs a bundler, because its files use `#` import names. The chunk rules in `astro.config.js` have
nothing to do with Babylon. They keep the training workers apart from the page, so they stay.

## Decisions

- **The engine has its own maths module and no Babylon.** A copy of the few functions it needs gives the
  same game to the last bit: 120 runs of Play, the arena and training, with 423 million numbers
  (`check-maths.mjs`). It takes the engine from 28 kB to 12 kB (gzip) in every page and worker. Its fields
  are written with `declare`. Without that, a tick takes 22% longer.
- **`h3-babylon` goes away.** The engine has the same helpers in `physics/latLng.ts`, and only the app
  uses the package. An empty package is not worth keeping. Versions that are published stay published.
- **One file knows about Lite.** The renderer takes lists of matrices and colours. All else is plain data
  and plain functions. If Lite changes, one file changes.
- **Solid owns the page, not the frame.** One component runs once. It holds the canvas, makes the renderer
  in `onSettled` and returns the clean-up. Signals hold only what changes rarely, such as "running",
  "paused" or "no WebGPU". Nothing that changes each frame goes through a signal, a store or an effect:
  one callback moves the game on, fills the lists and draws. There are no components for single rocks.
- **Pin the exact version of Lite** (`"1.48.0"`, no `^`). Its changelog lists 33 breaking changes between
  1.0 and 1.48, all in minor and patch releases. Upgrade on purpose, at least 7 days after a release,
  with pictures from `compare.mjs` before and after.
- **No `@babylonjs/lite-compat`.** It turns old imports into Lite calls. The game would keep its node tree
  and most of its cost, and every file would change twice.
- **No WebGPU, no game: show a message.** See below.
- **Tests run without a graphics card.** The frame, the view, the cells and the crash check are plain
  functions, so they run in Node, in `test/frame/`. Lite's own null engine
  only calls the frame callback; it cannot make a mesh. One test in a real browser covers the renderer.
  Chromium draws the game in software, so CI needs no graphics card. It passes on a Mac and on the Linux
  machines that CI uses ([what to try if it stops](browser-test.md)).

### Browsers without WebGPU

About 87% of people have a browser with full WebGPU, and 3% more have part of it
([Can I use](https://caniuse.com/webgpu), December 2026).

| Browser            | WebGPU                                                                     |
| ------------------ | -------------------------------------------------------------------------- |
| Chrome and Edge    | since 113 on Windows and Mac; on Linux since 144, on some graphics cards   |
| Safari on a Mac    | since Safari 26 on macOS 26                                                |
| iPhone and iPad    | since iOS 26. Older versions: off, behind a setting                        |
| Chrome on Android  | since 121, on Android 12 and later, on most phones                         |
| Firefox            | Windows since 141, Macs since 145 to 147. Not yet on Linux or Android      |
| Samsung Internet   | no                                                                         |

Sources: [the WebGPU group's list](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status),
[web.dev](https://web.dev/blog/webgpu-supported-major-browsers) and Can I use. The game needs a keyboard,
so on a phone people can only watch it. Computers matter most here, and there the gaps are old versions
of Safari and Firefox on Linux.

### Open decisions

These are for the owner. Each phase below assumes the recommendation.

1. **What colour are ships, rocks and the score?** Decided on 2026-12-25: a white material, and only the lights
   colour it. The game does so now, with Babylon.js. The other choice was a tint by latitude (`tinted` in the
   experiment). Opponents in the arena fly another ship now, from `ship/shipShapes.ts`, so the port needs it too.
2. **Is a message enough for browsers without WebGPU?** Recommended: yes. Those players lose the game,
   which fell back to WebGL before the switch. Keeping WebGL means keeping Babylon.js.
3. **Draw sharply on high-density screens?** Recommended: not in this project, because it changes the
   look. It is one setting. Look at it after the move.

## Performance

| Opportunity                                             | Gain                                          | Evidence                      | Cost, risk                                  | Where    |
| ------------------------------------------------------- | --------------------------------------------- | ----------------------------- | ------------------------------------------- | -------- |
| Do not load training data on the home page              | 483 kB of 1073 kB (gzip)                      | measured on the built site    | one rule for the build                      | done     |
| Lite in place of Babylon.js                             | 426 kB (gzip), 91 ms to the first picture     | table above                   | this project                                | 3, 5, 6  |
| One draw for all cells, no mesh or material for each    | no new graphics buffers (54 a second before)  | table above                   | done                                        | phase 3  |
| No node tree: write matrices from engine state          | most of 0.4 ms a frame                        | table above                   | done                                        | phase 5  |
| Leave out the two invisible layers                      | two blends of the whole screen                | read in the code, not timed   | none                                        | phase 3  |
| Skip lists with nothing in them                         | 22 draw calls became 9.9                      | counted                       | done                                        | phase 3  |
| Take the game out of the Solid store                    | 5 µs a tick (7.8 against 2.4)                 | seven runs in Node            | small; the reason is less code, not speed   | phase 7  |
| Stop drawing while the game is paused                   | all work while paused                         | counted: no picture           | done                                        | phase 6  |
| Make the shapes when the site is built                  | up to 60 kB raw (`earcut`, `quickhull3d` …)   | size by package               | a script to run by hand; do it later if ever | no ticket |

**Not worth doing for the game: fewer vectors in the physics.** The guess was that the physics makes
vectors on every tick. It hardly does. A tick makes 6 to 9 kB, and 76% of that is the spatial index, which
is built again each time. Vectors are under 5%. A whole tick takes 2.4 µs of a frame's 16,700. For
training, keeping the spatial index could save up to a fifth of a tick. Look at a profile of real training
first.

**Not worth doing now: replacing `h3-js`.** It is the largest thing left on the page, at 150 kB raw. The
engine needs it to know the cells.

## Phases

| #   | Ticket                                                                              | After                                                | Main files                                      |
| --- | ----------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------- |
| 1   | [smaller home page](../../tickets/closed/261225-repo-smaller-home-page.md)          | done                                                 | `astro.config.js`                               |
| 2   | [engine maths](../../tickets/closed/261225-game-engine-maths.md)                    | done                                                 | `packages/hexagonoids-engine`, `-environment`   |
| 3   | [Lite renderer](../../tickets/closed/261225-game-lite-renderer.md)                  | done                                                 | new files in `render/`                          |
| 4a  | [unused files](../../tickets/closed/261225-repo-unused-files.md)                    | done                                                 | files that nothing imports                      |
| 4b  | [observe mode's words](../../tickets/closed/261225-game-observe-text.md)            | done                                                 | `modes/ObserveOverlay.tsx`, `menu/`             |
| 5   | [plain frame](../../tickets/closed/261225-game-plain-frame.md)                      | done                                                 | new files in `frame/`, `ship/shipShapes.ts`     |
| 6   | [the switch](../../tickets/open/261225-game-lite-switch.md)                         | built; the owner has to play it                      | most of `components/hexagonoids`                |
| 7   | [no store around the engine](../../tickets/open/261225-game-no-engine-store.md)     | 6                                                    | `engine/`, `hexagonoids-engine/features/solid`  |
| 8   | [last of Babylon.js](../../tickets/open/261225-repo-babylon-cleanup.md)             | 6                                                    | `packages/h3-babylon`, docs                     |

- **At the same time:** 7 and 8 can run together, after 6.
- Phase 6 was the only large step. It can be undone as one commit.
- Phases 6 and 7 must pass the linter for Solid. Every ticket has a line that says how it keeps to the rules of
  Solid 2.

**What should not be done:** a phase that ports file by file, with both engines in one scene. The two
cannot share a canvas, so half a port does not run.

## Risks

- **Lite is six months old and changes often.** One file uses it, the version is pinned, and pictures show
  a change. The docs say that it does not replace Babylon.js, and that its API may still change.
- **The switch is one large change.** The parts were merged and tested before it. The scripts here compared
  the old and the new game on the same keys.
- **A graphics card can drop its connection.** Lite's own recovery crashes the page in 1.48.0, because it
  forgets the matrices of thin instances. The renderer makes the whole scene again instead, and a browser
  test crashes the graphics process to prove it.

## In this folder

| File                                          | What                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------- |
| `check-maths.mjs`                             | plays whole games with two builds of the engine, compares every bit     |
| `compare.mjs`                                 | plays Play, an arena or observe mode in two builds, compares the pictures |
| `measure.mjs`                                 | downloads, first picture, time for each frame, memory, draw calls       |
| `browser-test.md`                             | what to try when the browser test finds no WebGPU in CI                 |
| `browser.mjs`, `page-clock.js`                | shared: the browser, and a clock and random numbers that always repeat  |

Phase 6 deleted the experiment. The site is built into `apps/hexagonoids/dist`. To compare, build it before and after a
change, and copy the first build to another folder.

## Not checked

- Real iPhones, Android phones, Windows and Linux. Everything ran on one Apple computer.
- What a player feels. The owner has to play it.
