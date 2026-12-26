# How the game is put together

The game in the browser: `src/components/hexagonoids/`. The rules of the game are in
[`@heygrady/hexagonoids-engine`](../../../packages/hexagonoids-engine/README.md). The app draws the
engine's state, passes it the keys, and adds effects. Paths below start at
`src/components/hexagonoids/` unless they say otherwise.

## The component tree

`HexagonoidsCanvas.tsx` holds it all:

```text
SceneCanvas                    the canvas, the Babylon engine and scene
  EngineProvider               the game engine and its hooks
    AppModeProvider            play, observe or spawn-debug, from the URL
      Globe
        InputBridgeProvider    which flight keys are down
          SettingsProvider     sound on or off, and the number of opponents
            GameScreenProvider which screen is open, and the high scores
              NodeRegistryProvider
                EngineGameLoop   connects the engine's hooks to the scene
                ModeGameLoop     advances the game, one way per mode
                Ships, Bullets, Rocks
                EntityVisualSync copies positions from the engine to the meshes
                Cells, Lights
                ShipCamera       with Culling and the UI: the score
                GameSound        plays sounds as things happen
                ObserveOverlay   what observe mode is doing, in words
                GameMenu         every menu, and the keyboard
```

**The order matters.** Babylon calls per-frame functions in the order they were added. The game loops
come first, so the engine moves before anything reads its state in that frame.

## Engine hooks

The engine calls back into the app through hooks. `EngineGameLoop` sets four:

| Hook                      | What the app does                                                            |
| ------------------------- | ---------------------------------------------------------------------------- |
| `getRegenerationPosition` | puts the player's new ship at the centre of the camera, where they can see it |
| `verifyCollision`         | compares the drawn outlines before a ship crashes or is shot down            |
| `isRockOnScreen`          | says whether the camera would see a rock, so that none appears in view       |
| `onCollision`             | shows sparks for a hit rock and an explosion for a lost ship; visual only    |

`EngineGameLoop` also keeps rocks around the title screen while the game has no players. How rocks come
in and come back is in [the engine's docs](../../../packages/hexagonoids-engine/docs/rocks.md).

The engine asks for the outline check in the middle of a tick, before the nodes have moved.
`collision/createVerifyCollision.ts` moves the two things first, and turns ships to their new heading. The
check itself is in `collision/outlineCollisions.ts`. It is the same for a rock, another ship and a bullet. It draws both outlines on a flat sheet
that touches the globe under the ship, and looks for an overlap there. Straight edges stay straight on
that sheet, so the answer is right everywhere. A map of latitude and longitude is wrong near the poles
and the 180-degree line, and Babylon's own mesh test is not reliable for flat shapes on a sphere.

## Modes

| Path                | Mode          | What advances the game                                                  |
| ------------------- | ------------- | ----------------------------------------------------------------------- |
| `/`                 | `play`        | `PlayModeGameLoop`, from the player's keys, and pilots in the arena     |
| `/mode/observe`     | `observe`     | `modes/ObserveController.tsx`, from an agent that is training right now |
| `/mode/spawn-debug` | `spawn-debug` | `modes/SpawnDebugController.tsx`, to look at how rocks appear           |

Any other `/mode/*` path plays the normal game. `ModeGameLoop` mounts one of the three at a time, so
two loops never advance the same game.

`AppModeProvider` owns the mode, and keeps the page's address in step with it. The browser's Back button
changes the mode too. Whatever changes it, `onAppModeChange` calls its listeners in that same event. There
`GameScreenProvider` clears the old game. An effect could not, because Solid lets only an event or a frame
callback change the game.

Observe and spawn debug are tools for developers. In development builds the main menu lists them. A
production build opens them by their address only. Escape in either goes to the main menu.

### Observe mode

Training starts when the mode opens, in browser workers. No saved agent is loaded. The URL can change
the run:

| Parameter    | Values                                                                      | Default       |
| ------------ | --------------------------------------------------------------------------- | ------------- |
| `method`     | the algorithm, such as `NEAT`                                               | the profile's |
| `profile`    | a training profile, from `packages/hexagonoids-demo/src/features/profiles/` | `default`     |
| `agent`      | `hero`: the best of the newest generation. `best`: the best so far          | `hero`        |
| `playback`   | what the agent plays: `full-game`, `scenario` or `curriculum`               | `full-game`   |
| `curriculum` | with `playback=curriculum`: always play this exercise, `0` to `31`          | all in turn   |
| `iterations` | how many generations to train                                               | the profile's |

The fixed settings are in `modes/constants.ts`. An agent plays for ten seconds, or until its game ends,
before a newer one can take over.

## Play and Arena

These are two games in the same `play` mode of the page. `restartGame` starts Play, and `startArena` starts
the arena, where other ships fly. The rules of the arena, its pilots and the numbers that tune it are in
[the engine's docs](../../../packages/hexagonoids-engine/docs/arena.md). The app adds this:

- **Pilots.** `engine/useGameLoop.ts` asks a pilot for the keys of each opponent. To let trained agents fly,
  give `createOpponentPilots` another pilot there.
- **Looks.** Opponents fly several kinds of ship, another mix in each game (`ship/lookOf.ts`). No ship has a line in
  front of a pointed stern: that looks like a flame. All ships are in `ship/shipShapes.ts`: the outline that
  counts for hits, the pieces they break into, and where the flame goes.
- **Colours.** Ships, rocks, bullets and digits share one white material, and the lights colour it. The player's ship
  looks white where the spotlight is strong. Never dispose of a mesh together with its material: that takes it from
  all the others.
- **Sound.** Other ships are quiet when they are near, and silent when they are far. See [Sound](#sound).

## Screens and menus

The menus are HTML, drawn over the canvas by `menu/GameMenu.tsx`. The rows are real buttons, so the
mouse, touch and screen readers work. The letters come from the game's font, as SVG paths. During play
the menu is not on the page at all.

**One menu.** The main menu is the only one. Nothing is more than one step from it, and no other screen
offers a choice that it already has. During a pause it is the same menu, with Resume and End game in place
of Play and Arena. High scores, Settings, the arena's screen and the initials screen hold only their own
content and lead back to it. If a new screen needs a menu of its own, look for a simpler way first.

**One owner.** `menu/screenState.ts` is a small state machine in plain TypeScript. It knows the phase
(`title`, `playing`, `paused`, or `tool` for a developer tool), the game (`play` or `arena`) and the open
sub-screen (`arena`, `high-scores`, `settings` or `initials`). `nextScreen(state, event)` gives the next screen, or the same one if the event
makes no sense there. `GameScreenProvider` holds the state. Its `send(event)` is the only thing that
starts, pauses or ends a game, and it lets go of every key on the way. Another mode always starts from its
own first screen: the title, or the tool.

**Adding a game mode.** The main menu is the list in `menu/menuEntries.ts`. A new mode is one more
entry. It starts at once, like Play, or opens a screen if there is something to choose first, like Arena.
Add it to `GameType`, and it gets high scores of its own.

**Pause.** While a game is paused, the game loop does not call `engine.tick()`, so `engine.state.now`
stands still. Sparks, explosions and the camera run on that clock (`engine/gameTimer.ts`), so they stop
and go on with it. Use the game's clock, not `Date.now()`, for a new effect.

The game also pauses by itself when the window loses the focus or the tab is hidden
(`menu/usePauseWhenAway.ts`). It stays paused when the player comes back. Observe and spawn debug do not
pause.

**The end of a game.** A game ends with the last crash, or with End game during a pause. After a crash the
explosion plays out first. Then the screen opens that started the game, with the score on a line under the
title until the next one. For Play that is the main menu, for the arena its own screen. On both, Play is the
first row, so one key starts the next game. A score that makes the list asks for the initials on the way, and the line then says its place too.
There is no game-over screen. Developer tools never count.

After a crash the menu ignores keys for half a second (`QUIET_MS`), so a key that was meant for the game
does not start a new one.

## Input

`menu/useGameKeys.ts` has the only keyboard listeners in the game. For each key it asks `routeKey` in
`menu/routeKey.ts`, a plain function, who gets it:

| Goes to | When                                                                            |
| ------- | ------------------------------------------------------------------------------- |
| ship    | a flight key, while playing                                                     |
| menu    | arrows, W A S D, Space and Enter, and letters on the initials screen            |
| back    | Escape: one step back, pause or resume                                          |
| nobody  | a held key that repeats, or any menu key just after a game                      |
| page    | everything else, shortcuts, and keys for a link or field elsewhere on the page  |

The page also gets every key while the game is scrolled out of view.

`engine/inputBridge.ts` keeps the flight keys in a plain object, not in a Solid signal. The game loop
reads it once per frame, outside Solid's tracking, so a signal would add work and nothing else. A key
that was down when a menu closed does nothing until it is pressed again. So the Space that picks a row
never fires a shot.

## What the browser stores

Two small keys in `localStorage`, and nothing else:

| Key                      | Holds                                                                         | Size          |
| ------------------------ | ----------------------------------------------------------------------------- | ------------- |
| `hexagonoids:settings`   | sound on or off, and the number of opponents                                  | about 30 bytes |
| `hexagonoids:high-scores` | the last initials used, and the best 10 scores of each game with their initials and date | under 2 KB    |

A list never grows past 10 scores (`HIGH_SCORES_LENGTH` in `menu/highScores.ts`). Damaged data counts
as empty. When the browser blocks storage, the game keeps both in memory until the page closes.

## Sound

`sound/useGameSounds.ts` listens to the game and calls `play`, `hold` and `release` in
`sound/gameAudio.ts`. Nothing else in the game makes a sound. The sounds themselves are in
`sound/Sounds.tsx`, made of parts from `@heygrady/solid-tone`.

- **Loading.** Browsers block sound until the first key press or click. So `LazyAudio` in
  `sound/GameSound.tsx` loads Tone.js and the sounds only then, and not at all while the sound is off.
- **The thruster** is held as long as the ship's engine burns. A crash, a pause and scrolling the game out
  of view all release it. A hidden tab draws no frames, so a pause does not wait for the next one.
- **Other ships** have voices of their own, so ten of them never cut off a sound of the player's. The closer
  they are, the louder, up to 0.4 of the player's own shots (`sound/loudness.ts`). From 28° away nothing is
  heard. All their engines share one quiet sound. A ship that the player shoots down is as loud as the
  player's own.
- **When audio fails,** the page says so in the console and the game goes on in silence. That covers a
  browser without Web Audio, sounds that do not download and a sound that breaks while it plays.

## Meshes and pools

- **Pools.** `Ships`, `Rocks` and `Bullets` each make their own pool of reusable meshes
  (`engine/*NodePool.ts`) when they mount. A pool kept at module level would survive a hot reload
  and hold meshes from the old scene. `bulletMaster` in `bullet/createBulletNodes.ts` is still kept
  that way.
- **Registry.** `NodeRegistry.tsx` lists every mesh on the globe under a key: `ship:<id>`,
  `rock:<id>`, `bullet:<id>` or `cell:<id>`. `Culling.tsx` hides the ones outside the camera's view.
- **Positions.** `EntityVisualSync.tsx` copies each orientation from the engine every frame.
- **Scene store.** `store/scene/` holds the Babylon scene, the globe and the camera. It is not game
  state; that is in the engine.

- **Shapes.** The outlines are plain pairs of numbers in `ship/shipShapes.ts` and `rock/rockShapes.ts`. The meshes,
  the crash check and the menu's ship all come from them.

## The next picture: `render/` and `frame/`

The game is moving from Babylon.js to Babylon Lite
([the project](../../../.devnotes/projects/01-babylon-lite/README.md)). Two folders are ready for that. The site
does not use them yet, and the rest of this page describes what it does use.

- **`render/`** draws. `renderer.ts` is the only file that knows Babylon Lite. It takes lists of matrices and
  colours (`instances.ts`), one list for each shape (`shapes.ts`).
- **`frame/`** works out what to draw. `createFrame` in `frame.ts` reads the engine's state and fills those lists,
  once for each picture. It also has the four engine hooks from the table above. It knows no Babylon and no Solid, so
  its tests run in Node.

| File              | What it works out                                                           |
| ----------------- | --------------------------------------------------------------------------- |
| `frame.ts`        | one picture: ships, flames, rocks and bullets, and what the parts below add |
| `view.ts`         | where the camera is, what it sees, and how it follows the ship              |
| `cells.ts`        | which hexagons are lit, and how they fade                                   |
| `debris.ts`       | sparks, and the pieces of a broken ship                                     |
| `light.ts`        | the colour of the light over the camera                                     |
| `score.ts`        | the score and the lives                                                     |
| `crashCheck.ts`   | whether two outlines touch                                                  |
| `spawnMarkers.ts` | the red cells of spawn debug                                                |

A change to how the game looks has to go into both until the switch. `test/experiments/babylonLite.test.tsx` plays
the two side by side and fails when they differ.

## Cells

The hexagons that light up under ships, rocks and bullets are decoration. `Cells.tsx` finds the H3
cell under each one, and `cell/CellManager.ts` lights it and fades it over two seconds
(`CELL_VISITED_DURATION`). The cells reset when the game's clock goes back to zero.

## Text

The score and the screens use the font
[Asteroids Display](https://fontstruct.com/fontstructions/show/1534627/asteroids-display), converted
to `hud/AsteroidsFont.json` with [facetype.js](http://gero3.github.io/facetype.js/).
`hud/createTextMesh.ts` turns it into meshes for the score, the way
[Babylon describes](https://doc.babylonjs.com/features/featuresDeepDive/mesh/creation/set/text).
`hud/textPath.ts` turns it into SVG paths for the menus and for observe mode's words, which `VectorText` puts
on the page. The font has no parentheses, slash or
ampersand.

## Training in the browser

Observe mode and tic-tac-toe train in web workers. Each has one worker file, `train.worker.ts`, that says
which methods and which game its workers know:

- `src/components/hexagonoids/modes/training/`, started in `createObserveTrainingAdapter.ts`
- `src/components/tictactoe/`, started in `stores/game/actions/training.ts`

Vite makes a bundle of its own for each worker file. It finds them by the text
`new Worker(new URL('./train.worker.ts', import.meta.url), { type: 'module' })`, so write that in one piece.
Nothing about workers or their packages belongs in `astro.config.js`. The `yarn test:browser` command
checks that both pages train, in the dev server from a cold start and in the production build, and that no
code of the page ends up in a worker.

**What it costs.** A bundle shares nothing with the page, so what both use is downloaded twice
([vitejs/vite#16719](https://github.com/vitejs/vite/issues/16719)): at most the
34 kB (gzip) of tic-tac-toe's worker.

**Saved opponents.** Tic-tac-toe keeps its training in IndexedDB, one record for each pair of algorithm and
activation, five at most. `Training` checks a record when it loads it. A damaged one, or one from an
earlier version, is ignored, and the training starts fresh.

**Slow methods.** The page offers all five methods, and a generation of DES-HyperNEAT can take a minute. So the game
never needs the training to play on. The first opponent is untrained and there at once, "Keep Playing" plays the next
match against the same opponent, and a change of the settings stops the workers without waiting for them. Only the
opponent itself, and the exam that rates it, are made on the page's own thread, once after each training.
