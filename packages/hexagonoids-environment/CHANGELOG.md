# @heygrady/hexagonoids-environment

## 0.1.0

### Minor Changes

- e989e40: Agents now see things where they really are. Directions and speeds come from the ship's own axes, which
  the engine exports as `getShipAxes`. `yawToBearing` is gone. Agents from before this change are no use
  after it.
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
- d819d41: Node.js 24 or newer is required.
- 6ef0232: Agents learn to play. They now see 30 numbers that carry the judgements of a pilot: how close rocks and ships are in each direction, how soon something hits the ship, and where to aim. In the same training time they make more than twice the points per ship, and for the first time they get out of the way.

  They are trained for one of three goals: `hunter`, `miner` or `generalist` (`demo train --goal`, `createTraining({ goal })`). A flight is scored in points until its first crash, on average over 8 flights. Hits count in full only when the ship is in motion, three in ten shots hit and the flight lasts, so that no agent learns to be a gun that turns on the spot.

  `createNetworkPilot` flies a ship of the arena with a network, and `createHeroPilot` takes the newest network with each new ship. All agents have hands about as slow as a person's: ten decisions a second, 100 to 165 ms late, at most one shot in 0.6 seconds, and an aim at ships that is up to 80 degrees off.

  `simulateGame` gives `GameMetrics`. `spareShips: 0` ends a game at the first crash, and `others` plays it in the arena. `demo exam --others 4` does the same, and also reports ships shot down and time in motion. The old score, its scenarios and curriculum are gone, and with them the profiles, the lab, `demo baseline`, `demo scenarios`, `demo lab` and most options of `demo train`. `encodeGameState` takes the spatial queries as its third argument. The engine exports `canBeHit`.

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

### Patch Changes

- 8b6b5b1: The engine has its own `Vector3` and `Quaternion`, and exports them. It no longer needs Babylon.js, and neither
  does training. Games play the same, to the last bit.
- aa3b537: Training uses the new defaults of neat-js, which were tested, where it had copies of the old ones. What is still set here is the output activation. In tic-tac-toe, the three HyperNEAT methods can now give a link a negative weight, and `allActivations` is gone. Networks of the older version read their inputs differently, so saved genomes are refused with an error, and saved opponents are ignored. Train new ones.
- 28ebbe1: Both games use evolution-session 0.5. Networks that an earlier version saved are refused, because they no longer mean the same. In tic-tac-toe a saved opponent starts again. Training takes less time, above all with DES-HyperNEAT and ES-HyperNEAT.
- d819d41: Upgrade quick-lru to 8, and remove it where it was not used.
- Updated dependencies [e989e40]
- Updated dependencies [cfc5e5b]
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
- Updated dependencies [6ef0232]
- Updated dependencies [d819d41]
- Updated dependencies [f57b8d9]
- Updated dependencies [8a821b1]
- Updated dependencies [011faaf]
  - @heygrady/hexagonoids-engine@0.1.0
