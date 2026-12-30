# @heygrady/hexagonoids-engine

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

- 3ad34f8: The other ships in the arena learn when they die. While a ship is away, its population evolves for as many generations as fit into
  those four seconds, and the newest pilot comes back in it. While everybody flies, or in a pause, nobody learns, and the
  computer has its rest. Each ship keeps its goal for the whole game.

  The arena has more choices: 1 to 10 opponents, and "Rocks" from Low to Max.

  For code that uses the engine: `createOpponentPilots` gives `createPilot` the id of the player.

- 3dbc8f4: The arena is the whole globe. Before, ships and rocks that flew away came in again near you. Now nothing that lives is ever
  moved: a ship that flies out of sight is still out there, and you can go after it. A new ship comes in at rest, out of sight, on
  your side of the globe. There are 8 opponents at first, in place of 4, so that you still meet somebody.

  The globe always holds the same amount of rock, so the arena is never dry and never a swarm. "Rocks" in the menu sets how much: 20,
  32, 80 or 128 large rocks for Low, Medium, High and Max. Medium gives about as many on screen as Play. Max is for players who
  find High easy: there is hardly a calm moment. Nothing changes in Play.

  For code that uses the engine: the amount is the last argument of `startArena`. `findRoom` gives a place with room for something
  new. `ARENA_RANGE` is gone, and rule-based pilots leave out rocks on the other side of the globe, which makes them faster.

- 22d94e4: A game in the arena has three rounds, and the world goes on between them. `startNextRound`, `hasNextRound`, `winnerOf`,
  `pointsOf` and `findFreePlace` are for those who show it. Opponents have as many lives as a person. After the last one they
  start again with no points. `PlayerState` says with `opponent` who is one.
- cfc5e5b: Add the arena: a game with 2 to 10 other ships, which shoot at you and at each other. Shooting one down is worth
  1000 points. The other ships come in seven shapes, another mix in each game. The arena has high scores of its own.

  For code that uses the engine: `startArena` starts such a game, and `createOpponentPilots` presses the keys of the
  opponents. A `Pilot` is one function that sees the game and gives keys, so a trained agent can take the place of
  `createRulePilot`. `restartGame` now removes all players, not only the one it starts.

- A new game: the campaign. It goes through ten worlds, the weakest pilots first, and each is full of
  them. The player chooses how much rock there is. A round is won with
  more points than all pilots of the world together, and two of three rounds open the next world. The camera flies there over the map. The
  browser remembers how far you are. At the end stand all ten worlds with the points of both sides, and there is a list of high
  scores for whole campaigns.

  For code that uses the engine: `startWithCountdown` lets the first round begin with 3, 2, 1, and `startNextGame` plays three more rounds in the
  same world.

  A new round no longer takes the points and the lost ships of the opponents. Both start again when one loses its fourth ship. `roundPoints` of a
  player, and `made` in `state.rounds`, are what it has made in one round.

- 22f10dd: Removed `SHIP_VALUE`, which changed nothing in the game.
- 96e82e4: Removed the hooks `onEntitySpawned`, `onEntityDestroyed` and `onWaveSpawned`, which nothing ever called.
- a56bc9a: `detectCollisions` reports every rock that touches a ship, not only the first. When `verifyCollision` turns one down, the next one is looked at in the same tick, so a near miss can no longer hide a real crash. A ship still crashes once in a tick. `ManagedSpatialQueries` has a new `queryRocksIntersect`.
- 6799aa4: A step of the engine takes a fifth less time, and a whole arena with four opponents runs almost three times as fast. Every
  game is the same as before, to the last bit.

  - The engine compares every ship and bullet with every rock. `SpatialIndex`, `buildSpatialIndex` and the other exports
    for it are gone, and so are `queryRocksNear` and its relatives on the game. Look through `game.state.rocks` instead.
  - `detectCollisions(state)` takes only the state, and a `CollisionPair` has no `distance`.
  - An agent needs no `spatialQueries` in its context, and `encodeGameState(state, playerId, reuse?, aimsOff?)` does not
    take them.
  - A rule-based pilot takes a third of the time to decide what to do.

- 9912c72: A shot scores even if the ship that fired it crashed before it hit. Once the game is over, the score is final.

  A bullet has the `playerId` of the player who fired it, in place of `ownerId`, the ship. In training, `landShots()` lets the shots that are still in the air land after the last crash, and they count.

- e3acbaf: Uses the neat-js packages released on 2026-12-25, which are ES modules only. Networks are a `StaticExecutor` with `forward`, and no longer a `SyncExecutor` with `execute`. The tournament is an `EvaluationSchedule`, and can save its state and go on with it. `createEnvironment` of hexagonoids-environment moved from `/node` to the main entry. The library's random numbers changed, so a seed gives other games than before.
- cf80302: `@heygrady/hexagonoids-engine/solid` is gone, with `createReactiveEngine` and all its hooks. Use `createGame`, whose state
  is a plain object. It has `reseed` now, and the option `hooks`, for every tick that gets none of its own. To show something
  of the game on a page, read `game.state` in a frame callback. The package no longer needs Solid.
- d819d41: Node.js 24 or newer is required.
- 77c894f: Overseer is a new game: a world of 10, 30 or 60 pilots, and you fly through it. They do not see you, and nothing hurts you. Your
  shots do hit rocks and ships. Each pilot lives until something kills it, and then its population learns until the ship is back. So they
  get better while you watch, and shooting somebody gives that population its turn. V shows you the whole globe. New ships come in
  all over it, and you see them grow.

  It has no score and no end. When you leave, the world waits, and it goes on when you come back. Other numbers of ships and rocks change
  that world, and start no new one.

  For code that uses the engine: `setOpponents` changes how many opponents there are while a game goes on.

- d44d4cb: `startOverseer` starts the world of the arena with an overseer in place of a person. No pilot sees that ship and nothing hits
  it, and its shots hit rocks and ships. It has room for 60 pilots, and they come back anywhere on the globe.

  `copyGame` copies a game as it is now, and `startFromCopy` goes on from there. A copy is plain data and can go to a
  worker.

  `reseed` now makes the game an ordinary one again. Before, observe mode after a game in the arena still got the
  arena's rocks.

- 6ef0232: Agents learn to play. They now see 30 numbers that carry the judgements of a pilot: how close rocks and ships are in each direction, how soon something hits the ship, and where to aim. In the same training time they make more than twice the points per ship, and for the first time they get out of the way.

  They are trained for one of three goals: `hunter`, `miner` or `generalist` (`demo train --goal`, `createTraining({ goal })`). A flight is scored in points until its first crash, on average over 8 flights. Hits count in full only when the ship is in motion, three in ten shots hit and the flight lasts, so that no agent learns to be a gun that turns on the spot.

  `createNetworkPilot` flies a ship of the arena with a network, and `createHeroPilot` takes the newest network with each new ship. All agents have hands about as slow as a person's: ten decisions a second, 100 to 165 ms late, at most one shot in 0.6 seconds, and an aim at ships that is up to 80 degrees off.

  `simulateGame` gives `GameMetrics`. `spareShips: 0` ends a game at the first crash, and `others` plays it in the arena. `demo exam --others 4` does the same, and also reports ships shot down and time in motion. The old score, its scenarios and curriculum are gone, and with them the profiles, the lab, `demo baseline`, `demo scenarios`, `demo lab` and most options of `demo train`. `encodeGameState` takes the spatial queries as its third argument. The engine exports `canBeHit`.

- f64f1ae: Retire duplicate TypeScript physics and simulation code so the Rust/WASM engine (`hexagonoids-core` / `hexagonoids-wasm`) is the single source of truth.

  - Add `game_clone`, direct entity placement helpers (`game_spawn_rock_at`, `game_spawn_ship_at`, `game_spawn_bullet_at`), and state helpers (`game_clear_rocks`, `game_clear_entities`, `game_ensure_player`, `game_remove_player`, `game_set_player_score`, `game_set_player_lives`, `game_set_player_burst_fuel`, `game_clear_player_regen`, `game_set_ship_velocity`, `game_kill_player`, `game_filter_rocks_near`, `game_set_mode`) to `WasmGameHandle`.
  - Add `WasmSimulation` wrapper in `@heygrady/hexagonoids-environment` and migrate `dodging`, `timeTrialExam`, `pilotRating`, `simulateGame`, and `flyTogether` onto it.
  - Remove duplicate TS simulation/physics files and obsolete unit tests from `@heygrady/hexagonoids-engine`, keeping pure math, world metadata, constants, types, read-only helpers, and `createRulePilot`.
  - Replace `wasmParity.test.ts` and `wasmGameParity.test.ts` with `wasmGame.test.ts` verifying `WasmGameHandle` behavior directly.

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

- 6fe7d1c: Opponents in the arena shoot rocks and each other wherever they are. Before, their guns worked only near a person, so far from
  the screen they could neither defend themselves nor score. What an opponent fires where no person sees that ship goes
  through the ships of people (`BulletState.isFromAfar`). `canShoot` is gone.
- f1b339d: Keep spawns near the player with safe ship clearance on small worlds, cap small-world opponent company range to the player hemisphere, and apply a sub-linear surface curve for small-world rock counts.
- 8a821b1: The two pieces of a split rock always part. Half of the time, each started on the side that the other flew to, so their paths crossed. Their sizes, speeds and spread are as before.
- 011faaf: The ship turns the same at every frame rate. A short press turned it less at 30 steps a second, and more at 144, than at 60, the rate that the game was tuned at. Agents train at 30 steps a second, so they now fly a ship that turns as the player's does.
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

- 9e3573a: Cap AI opponent burst reserve spray to a 5-shot burst with a cooldown pause so bots no longer fire unrestricted streams.
- dc3cd39: A generation of the arena's pilots takes about 15% less work, with the same results to the last bit. The collisions read the
  places of all rocks from one list of numbers, and a rule-based pilot no longer sorts all rocks to find the nearest.

  The training commands in Node take about 40% less memory: each worker has a limit for the room that V8 keeps for new objects.

- 8b6b5b1: The engine has its own `Vector3` and `Quaternion`, and exports them. It no longer needs Babylon.js, and neither
  does training. Games play the same, to the last bit.
- aa3b537: Training uses the new defaults of neat-js, which were tested, where it had copies of the old ones. What is still set here is the output activation. In tic-tac-toe, the three HyperNEAT methods can now give a link a negative weight, and `allActivations` is gone. Networks of the older version read their inputs differently, so saved genomes are refused with an error, and saved opponents are ignored. Train new ones.
- 28ebbe1: Both games use evolution-session 0.5. Networks that an earlier version saved are refused, because they no longer mean the same. In tic-tac-toe a saved opponent starts again. Training takes less time, above all with DES-HyperNEAT and ES-HyperNEAT.
- d819d41: Upgrade quick-lru to 8, and remove it where it was not used.
- b76cd1f: Allow rocks to spawn anywhere on the globe during `supplyGlobe` in `overseer` mode, matching `bringInOpponent` so small worlds stay smoothly populated.
