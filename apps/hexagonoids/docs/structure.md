# How the game is put together

The game in the browser: `src/components/hexagonoids/`. The rules of the game are in
[`@heygrady/hexagonoids-engine`](../../../packages/hexagonoids-engine/README.md). The app draws the
engine's state, passes it the keys, and adds effects. Paths below start at
`src/components/hexagonoids/` unless they say otherwise.

## The component tree

`HexagonoidsCanvas.tsx` holds it all:

```text
SceneCanvas                  the canvas, the Babylon engine and scene
  EngineProvider             the game engine and its hooks
    AppModeProvider          play, observe or spawn-debug, from the URL
      Globe
        InputBridgeProvider  which keys are down
          NodeRegistryProvider
            EngineGameLoop   connects the engine's hooks to the scene
            ModeGameLoop     advances the game, one way per mode
            Ships, Bullets, Rocks
            EntityVisualSync copies positions from the engine to the meshes
            Cells, Lights
            ShipCamera       with Culling and the UI: score, start, end and observe screens
```

**The order matters.** Babylon calls per-frame functions in the order they were added. The game loops
come first, so the engine moves before anything reads its state in that frame.

## Engine hooks

The engine calls back into the app through hooks. `EngineGameLoop` sets three:

| Hook                      | What the app does                                                            |
| ------------------------- | ---------------------------------------------------------------------------- |
| `getRegenerationPosition` | puts a new ship at the centre of the camera, so the player can see it        |
| `verifyCollision`         | compares the drawn outlines of a ship and a rock before the crash counts     |
| `onCollision`             | shows sparks for a hit rock and an explosion for a crashed ship; visual only |

`EngineGameLoop` also adds rocks to the title screen while the game has no players.

The engine asks for the outline check in the middle of a tick, before the nodes have moved.
`collision/createVerifyCollision.ts` moves the ship and the rock first, and turns the ship to its new
heading. The check itself is in `collision/verifyShipRockCollision.ts`. It draws both outlines on a flat sheet
that touches the globe under the ship, and looks for an overlap there. Straight edges stay straight on
that sheet, so the answer is right everywhere. A map of latitude and longitude is wrong near the poles
and the 180-degree line, and Babylon's own mesh test is not reliable for flat shapes on a sphere.

## Modes

| Path                | Mode          | What advances the game                                                  |
| ------------------- | ------------- | ----------------------------------------------------------------------- |
| `/`                 | `play`        | `PlayModeGameLoop`, from the player's keys                              |
| `/mode/observe`     | `observe`     | `modes/ObserveController.tsx`, from an agent that is training right now |
| `/mode/spawn-debug` | `spawn-debug` | `modes/SpawnDebugController.tsx`, to look at how rocks appear           |

Any other `/mode/*` path plays the normal game. `ModeGameLoop` mounts one of the three at a time, so
two loops never advance the same game.

From the start screen, Shift+O opens observe mode and Shift+S opens spawn debug. The hint shows only
in development builds, but the keys work everywhere. Escape leaves observe mode.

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

## Start and restart

`StartScreen` and `EndScreen` call the engine's `restartGame` inside one `engine.mutate()`, then move
the camera to the new ship. There is no player before the first key press. The end screen ignores
keys for its first second.

## Input

`engine/useInputBridge.ts` keeps the pressed keys in a plain object, not in a Solid signal. The game
loop reads it once per frame, outside Solid's tracking, so a signal would add work and nothing else.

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

## Cells

The hexagons that light up under ships, rocks and bullets are decoration. `Cells.tsx` finds the H3
cell under each one, and `cell/CellManager.ts` lights it and fades it over two seconds
(`CELL_VISITED_DURATION`). The cells reset when the game's clock goes back to zero.

## Text

The score and the screens use the font
[Asteroids Display](https://fontstruct.com/fontstructions/show/1534627/asteroids-display), converted
to `hud/AsteroidsFont.json` with [facetype.js](http://gero3.github.io/facetype.js/).
`hud/createTextMesh.ts` turns it into meshes the way
[Babylon describes](https://doc.babylonjs.com/features/featuresDeepDive/mesh/creation/set/text).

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
28 kB (gzip) of tic-tac-toe's worker.

**Saved opponents.** Tic-tac-toe keeps its training in IndexedDB, one record for each pair of algorithm and
activation, five at most. The session checks a record when it loads it. One that it cannot read is ignored,
with a warning in the console, and the training starts fresh.
