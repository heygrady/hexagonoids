# @heygrady/hexagonoids-environment

## 0.1.0

### Minor Changes

- e989e40: Agents now see things where they really are. Directions and speeds come from the ship's own axes, which
  the engine exports as `getShipAxes`. `yawToBearing` is gone. Agents from before this change are no use
  after it.
- c704fbc: "Opponents" goes from 0 to 10, and "Play" is gone from the menu. With 0 you are alone on the whole globe, for three rounds. There are
  more and more rocks while you live: each minute brings as much again as there was at the start. Each round begins with the amount that
  you chose. After a round the camera pulls back until
  you see the whole globe. The top right has your earlier rounds, and the result has your best game. High scores has one list for games
  alone and one for games with opponents. Old scores of Play are not kept.

  For code that uses the engine: `startArena` with 0 opponents takes the place of `restartGame`, and `state.rockGrowth` says how much rock
  comes on top in a minute. The game mode `single` is gone, and so are the waves: `supplyRocks`, `spawnWave`, `returnLostRocks`, `waveSize`,
  `ROCK_RANGE`, `ROCK_AIM_SPREAD`, the `WAVE_*` constants and the `wave` of a player. `fillGlobe` and `rockAmount` are new.

  Training with `alone`, observe mode and `demo exam` fly in this game too, so their scores do not compare with older ones.

- 0c9363a: Nobody shoots you from off screen in the arena, so you see who hits you. Another ship is safe for two seconds when it comes in, as
  your own ship is.

  Pilots learn with the same rules. Time pays only near another ship, so they do not learn to hide. They aim better and shoot
  less, about 5 times a minute in place of 70. Saved populations of the older version are dropped, because their hands were others.

- f74e5c0: Replace the fixed 1.2 s shot pause and 12° aim jitter in `PILOT_HANDS` with a fighter-plane burst-heat gun curve (`shotPause = 200 ms`, `heatPerShot = 0.34`, `coolPerSec = 0.35`, `overheatRelease = 0.40`) and `6°` aim jitter across both TypeScript and Rust (WASM + N-API).
- 4c0d904: Hunters and generalists of the arena learn to get out of the way of rocks. After each world, all of its networks get the same
  four close calls: moments of that world, two seconds before a ship hit a rock. A network loses points for those that it does not
  survive. After 500 generations, pilots hit a third fewer rocks and make a fifth more points.

  A `Goal` says with `closeCalls` whether it has them. The miner does not, because it learned to keep away from rocks.
  `flyTogether` has a new option, `onCloseCall`, and `getsAway` says whether a pilot survives such a moment.

  The saved pilots go on, because they see and do the same as before.

- 554c4ad: Include incoming enemy bullets in the `danger` observation inputs (`18–25`) across both TypeScript and Rust encoders, using the same projection and 3-second time-to-impact formula as rocks and ships (within rock sight range, excluding the ship's own bullets).
- 6799aa4: A step of the engine takes a fifth less time, and a whole arena with four opponents runs almost three times as fast. Every
  game is the same as before, to the last bit.

  - The engine compares every ship and bullet with every rock. `SpatialIndex`, `buildSpatialIndex` and the other exports
    for it are gone, and so are `queryRocksNear` and its relatives on the game. Look through `game.state.rocks` instead.
  - `detectCollisions(state)` takes only the state, and a `CollisionPair` has no `distance`.
  - An agent needs no `spatialQueries` in its context, and `encodeGameState(state, playerId, reuse?, aimsOff?)` does not
    take them.
  - A rule-based pilot takes a third of the time to decide what to do.

- 060963c: Pin `@neat-evolution/executor` to `^0.6.0` via root Yarn `resolutions` so all `@neat-evolution/*` packages emit `packedPhenotype` v1 and actually run on Rust WASM / N-API instead of silently falling back to JS; fail loudly when an accelerated runner is active and an executor lacks `packedPhenotype` v1 or when browser WASM fails to load; adopt `CPPN` as the default pilot algorithm.
- 2f99f01: Add optional `opponents` (Hall-of-Fame) support to `scoreTogether` and `scoreTogetherBatch` in `@heygrady/hexagonoids-environment`, automatically snapshot and persist gen 20 & gen 60 Hall-of-Fame opponents in `createWorldSchedule`/`createTraining`, add `pruneChampionLinks` one-shot dead-link trimming and automatic Rayon `scoreTogetherBatch` acceleration in `polishChampion`/`polishChampionAsync`, and transition browser training cleanly from pure `CPPN` (with HoF) to long, uninterrupted `SNES` polishing at generation 60.
- 9912c72: A shot scores even if the ship that fired it crashed before it hit. Once the game is over, the score is final.

  A bullet has the `playerId` of the player who fired it, in place of `ownerId`, the ship. In training, `landShots()` lets the shots that are still in the air land after the last crash, and they count.

- 8d3e1b6: Add shared aiming moments (`hitsTarget` / `hits_target` in TypeScript and Rust WASM/N-API) enabled for `miner`, and cap default `miner` training flights at 40 s (`maxTicks = 1200`), lifting miner unseen-exam rock points by ~31% at the same wall-clock time while cutting miner generation latency by ~23%.
- e3acbaf: Uses the neat-js packages released on 2026-12-25, which are ES modules only. Networks are a `StaticExecutor` with `forward`, and no longer a `SyncExecutor` with `execute`. The tournament is an `EvaluationSchedule`, and can save its state and go on with it. `createEnvironment` of hexagonoids-environment moved from `/node` to the main entry. The library's random numbers changed, so a seed gives other games than before.
- d819d41: Node.js 24 or newer is required.
- 729dfd9: Pilots are trained for points of the game, and for nothing else. Before, a second near another ship paid up to 60 points, and
  the longer a generalist trained, the more it lived on that and the less it fired.

  A generation flies together in the arena, as opponents of each other. `createTraining({ alone: true })` and
  `demo train --alone` let each network fly alone in Play, as observe mode does. `flyTogether` and `scoreTogether` are for those who
  want to do the same, and `flyForGoal` now always flies alone in Play.

  The saved pilots of the arena start over, because they learned another game.

- 6ef0232: Agents learn to play. They now see 30 numbers that carry the judgements of a pilot: how close rocks and ships are in each direction, how soon something hits the ship, and where to aim. In the same training time they make more than twice the points per ship, and for the first time they get out of the way.

  They are trained for one of three goals: `hunter`, `miner` or `generalist` (`demo train --goal`, `createTraining({ goal })`). A flight is scored in points until its first crash, on average over 8 flights. Hits count in full only when the ship is in motion, three in ten shots hit and the flight lasts, so that no agent learns to be a gun that turns on the spot.

  `createNetworkPilot` flies a ship of the arena with a network, and `createHeroPilot` takes the newest network with each new ship. All agents have hands about as slow as a person's: ten decisions a second, 100 to 165 ms late, at most one shot in 0.6 seconds, and an aim at ships that is up to 80 degrees off.

  `simulateGame` gives `GameMetrics`. `spareShips: 0` ends a game at the first crash, and `others` plays it in the arena. `demo exam --others 4` does the same, and also reports ships shot down and time in motion. The old score, its scenarios and curriculum are gone, and with them the profiles, the lab, `demo baseline`, `demo scenarios`, `demo lab` and most options of `demo train`. `encodeGameState` takes the spatial queries as its third argument. The engine exports `canBeHit`.

- f64f1ae: Retire duplicate TypeScript physics and simulation code so the Rust/WASM engine (`hexagonoids-core` / `hexagonoids-wasm`) is the single source of truth.

  - Add `game_clone`, direct entity placement helpers (`game_spawn_rock_at`, `game_spawn_ship_at`, `game_spawn_bullet_at`), and state helpers (`game_clear_rocks`, `game_clear_entities`, `game_ensure_player`, `game_remove_player`, `game_set_player_score`, `game_set_player_lives`, `game_set_player_burst_fuel`, `game_clear_player_regen`, `game_set_ship_velocity`, `game_kill_player`, `game_filter_rocks_near`, `game_set_mode`) to `WasmGameHandle`.
  - Add `WasmSimulation` wrapper in `@heygrady/hexagonoids-environment` and migrate `dodging`, `timeTrialExam`, `pilotRating`, `simulateGame`, and `flyTogether` onto it.
  - Remove duplicate TS simulation/physics files and obsolete unit tests from `@heygrady/hexagonoids-engine`, keeping pure math, world metadata, constants, types, read-only helpers, and `createRulePilot`.
  - Replace `wasmParity.test.ts` and `wasmGameParity.test.ts` with `wasmGame.test.ts` verifying `WasmGameHandle` behavior directly.

- 77a2e3a: Enable Rust WASM (`+simd128`) acceleration in browser training workers (`train.worker.ts` and `population.worker.ts`) and raise default training robustness from 8 to 40 flights per generation across 4 worlds (10 flights/world) with 8 close calls per world (32 per generation), cutting fitness noise while staying under 1 s/generation in parallel.
- f57b8d9: There is always a rock to shoot or dodge. Rocks stay near the ship: one that flies off comes in again from
  another side after a few seconds, where it used to be gone for most of a minute. New rocks always start off
  screen; more than a quarter of them used to appear in view. Waves start with 3 large rocks and grow by one,
  up to 12, and the next comes when 2 rocks are left.

  For code that uses the engine: `supplyRocks` replaces `checkWaveSpawn` and `evaluateWaveSpawnGate`, and five
  constants replace all the `ROCK_WAVE_*`, `ROCK_SPAWN_*`, `ROCK_ENCOUNTER_*` and `SCORE_*` ones. The wave number
  moved from the game to each player, so `useWave` is gone too. Set `rockSupply` to `false` for a game that places
  its own rocks. The new hook `isRockOnScreen` keeps rocks from appearing in view.

  Scenario banks have a new form (`compact-v7`), and older ones are refused. Agents from before this change have to
  be trained again.

- 209e3b7: Accelerate the Rust simulation engine (WASM and N-API) and wire Rayon multi-world batching (`flyTogetherBatchNative`):

  - Switch release profile LTO from `thin` to `fat`.
  - Split rock coordinates into contiguous SoA `rock_x`/`rock_y`/`rock_z` arrays with a lazy 32-band Y-latitude spatial index (`RockBandIndex`) using exact `|Δy| <= sqrt(2 * (1 - cos(θ)))` bounds and live-coordinate drift tracking (plus a fast linear path for `< 24` rocks in close-call snapshots).
  - Eliminate per-tick allocations with reusable `StepScratch`, `DodgingScratch`, `LookBack` snapshot recycling, and hoisted `to_land`; remove duplicate `LookBack::before_crash` clone on ship-rock collisions.
  - Optimize `encoding.rs` (branchless 8-octant `direction_of` with exact tie fallback, hoisted `speed2`/`rs`, exact algebraic early-out in `aim_at_opt`, upper-bound skip of the second `atan2`, and `encode_game_state_for_ship`), `pilot.rs` (precomputed 12-direction escape sin/cos table, `(x*x+y*y).sqrt()` instead of `hypot`, coast-crash early skip), and `vm.rs` (cached raw pointers in `execute_compiled`).
  - Skip `supply_globe` when `rock_growth === 0` and rock counts haven't changed.
  - Expose optional `flyTogetherBatch` on `AcceleratedArenaRunner`, wire `addon.flyTogetherBatchNative` in Node, add `scoreTogetherBatch` in `@heygrady/hexagonoids-environment`, and support optional `evaluateBatch` in `createWorldSchedule`.

- 5cf46a0: Add Rust WebAssembly (`+simd128`) and native Node N-API (`rayon`) simulation backend for `flyTogether` / `scoreTogether` using `@neat-evolution/executor@0.6.0` `PackedPhenotype` v1, with auto-generated Rust constants from `constants.ts` and transparent TypeScript fallback when Rust artifacts are absent.
- 6fe7d1c: Opponents in the arena shoot rocks and each other wherever they are. Before, their guns worked only near a person, so far from
  the screen they could neither defend themselves nor score. What an opponent fires where no person sees that ship goes
  through the ships of people (`BulletState.isFromAfar`). `canShoot` is gone.
- 46890a2: Pilots learn in the same world that they meet in the arena. With `others`, `simulateGame` starts the arena on the whole globe.

  `simulateGame` has two new settings. `startSpeed` gives each new ship of the agent a push in a random direction, up to that share
  of the top speed, so that it has to fly from the first second. `isOver` ends a flight early. Training uses half of the top speed.

- eb83140: Adopt Variant B training goals and high-density arena defaults:

  - Clean point weights: `hunter` (`rock: 1, ship: 2`), `miner` (`rock: 1, ship: 0.5`), `generalist` (`rock: 1, ship: 1`), with `closeCalls: true` and `aimMoments: false` for all three goals.
  - Remove the 40 s `maxTicks = 1200` cap for `miner` in `createTraining` and `polishChampion`.
  - Thread optional `globeRocks` through `flyTogether`, `scoreTogether`, `scoreTogetherBatch`, `HexagonoidsEnvironment`, `createTraining`, and the Rust core/N-API/WASM bindings.
  - Raise the default training arena density on Home to High (`80` rocks, `14` seats), scaled by planet size via `seatsOn` and `rockSurface`.

- 3dbe6c3: Each world has pilots of its own. In the arena, every opponent comes from another world, and the result of a round says which. When it
  loses a ship, the pilots of its world learn, by the size and the rocks of that world. In the campaign you meet the pilots who live there.
  They begin as copies of the pilots that your browser has already, and those are kept.

  For code that uses the packages: `createTraining` takes a `world`, `seatsOn` says how many ships learn together there, `from` of
  a player is the world that its pilot is from, and `turnDone` records the points of a turn.

- ac6e035: Games can be on other worlds: Ultima, Pale, Brim, Cinder, Amber, Rust, Haze, Deep, Halo and Magnus. Each has its own size and its
  own light. The ship handles the same on all of them. A small world has a near horizon and few rocks, and a giant has many. For now
  they are only behind an address such as `?world=pale`. Nothing changes on Home.

  For code that uses the engine: `createGame` takes a `world`, `worldOf` gives one of the catalogue, and `state.world` says where a game is.
  `accelerateShip` takes the `stretch` of the world. The movement functions have lost their `radius`, which none of them used. What a
  network sees is in lengths, so it can fly on a world where it did not learn.

### Patch Changes

- ead7984: The other ships in the arena learn while you play. There are three populations: hunters, miners and generalists. They evolve
  from nothing in your own browser. A ship that comes back gets the newest pilot. Until there is one, a rule-based pilot flies.

  The populations are saved in the browser, and go on at the next visit. "Reset population" in the settings starts over,
  and keeps the old ones under other names.

  The bottom right shows how many generations they have evolved, and what a pilot makes on average with its four ships. The training
  takes half of the cores, and at most six.

  Observe mode trains on the same workers, with other random numbers on each visit. `createTraining` accepts `workers`, so that
  several populations can share them.

- e4ad5ab: Upgrade `@neat-evolution/*` to the rebalanced multi-species defaults (`speciesTarget: 6`, `populationSize: 120`, `dropoffAge: 30`, anti-bloat link/node removal) and workload presets.
- 8b6b5b1: The engine has its own `Vector3` and `Quaternion`, and exports them. It no longer needs Babylon.js, and neither
  does training. Games play the same, to the last bit.
- aa3b537: Training uses the new defaults of neat-js, which were tested, where it had copies of the old ones. What is still set here is the output activation. In tic-tac-toe, the three HyperNEAT methods can now give a link a negative weight, and `allActivations` is gone. Networks of the older version read their inputs differently, so saved genomes are refused with an error, and saved opponents are ignored. Train new ones.
- 28ebbe1: Both games use evolution-session 0.5. Networks that an earlier version saved are refused, because they no longer mean the same. In tic-tac-toe a saved opponent starts again. Training takes less time, above all with DES-HyperNEAT and ES-HyperNEAT.
- d819d41: Upgrade quick-lru to 8, and remove it where it was not used.
- Updated dependencies [e989e40]
- Updated dependencies [c704fbc]
- Updated dependencies [0c9363a]
- Updated dependencies [3ad34f8]
- Updated dependencies [3dbc8f4]
- Updated dependencies [22d94e4]
- Updated dependencies [cfc5e5b]
- Updated dependencies [9e3573a]
- Updated dependencies
- Updated dependencies [dc3cd39]
- Updated dependencies [22f10dd]
- Updated dependencies [96e82e4]
- Updated dependencies [8b6b5b1]
- Updated dependencies [a56bc9a]
- Updated dependencies [6799aa4]
- Updated dependencies [9912c72]
- Updated dependencies [aa3b537]
- Updated dependencies [28ebbe1]
- Updated dependencies [e3acbaf]
- Updated dependencies [cf80302]
- Updated dependencies [d819d41]
- Updated dependencies [77c894f]
- Updated dependencies [d44d4cb]
- Updated dependencies [6ef0232]
- Updated dependencies [d819d41]
- Updated dependencies [f64f1ae]
- Updated dependencies [f57b8d9]
- Updated dependencies [6fe7d1c]
- Updated dependencies [f1b339d]
- Updated dependencies [8a821b1]
- Updated dependencies [011faaf]
- Updated dependencies [b76cd1f]
- Updated dependencies [3dbe6c3]
- Updated dependencies [ac6e035]
  - @heygrady/hexagonoids-engine@0.1.0
