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

The engine calls back into the app through hooks. `EngineGameLoop` sets four:

| Hook                      | What the app does                                                            |
| ------------------------- | ---------------------------------------------------------------------------- |
| `getRegenerationPosition` | puts a new ship at the centre of the camera, so the player can see it        |
| `verifyCollision`         | compares the drawn outlines of a ship and a rock before the crash counts     |
| `isRockOnScreen`          | says whether the camera would see a new rock, which then starts further out  |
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

## Training modules for the browser

A training worker loads its algorithm by URL, so the build must keep each algorithm in a file of its
own. That takes three parts, for the game and for tic-tac-toe alike:

1. `modules/*Pathname.ts`: one small file for each algorithm, one for the environment and one for the
   executor (the code that runs a network).
2. `import.meta.glob('./modules/*.ts')`, which finds them. The code then reads the built file's path
   out of the text of the import function. That is in `modes/training/getModulePathnamesForAlgorithm.ts`
   and in `src/components/tictactoe/createGame.ts`.
3. `manualChunks` in `astro.config.js`, which gives each of them its own file in the build. The
   comments there say why.

This depends on how Vite writes a dynamic import, so check a production build after a Vite update.
