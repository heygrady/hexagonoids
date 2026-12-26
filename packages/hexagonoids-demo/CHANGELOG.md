# @heygrady/hexagonoids-demo

## 0.1.0

### Minor Changes

- e989e40: Agents now see things where they really are. Directions and speeds come from the ship's own axes, which
  the engine exports as `getShipAxes`. `yawToBearing` is gone. Agents from before this change are no use
  after it.
- 9eb7ef0: `hexagonoids-demo exam` says how well a trained network really plays: points, time in the air, crashes and use of the buttons in whole games, next to a pilot that presses random buttons.
- aa3b537: Training uses the new defaults of neat-js, which were tested, where it had copies of the old ones. What is still set here is the output activation. In tic-tac-toe, the three HyperNEAT methods can now give a link a negative weight, and `allActivations` is gone. Networks of the older version read their inputs differently, so saved genomes are refused with an error, and saved opponents are ignored. Train new ones.
- 28ebbe1: Both games use evolution-session 0.5. Networks that an earlier version saved are refused, because they no longer mean the same. In tic-tac-toe a saved opponent starts again. Training takes less time, above all with DES-HyperNEAT and ES-HyperNEAT.
- e3acbaf: Training runs on `EvolutionSession` of the released neat-js. `createTraining` gives a session with the settings that suit the game, and it can stop, be saved and go on. The evolution managers, the algorithm registries, the module paths and the serialization code are gone. Two runs with the same seed now give the same agents. The first generation is number 1. Saved files name their method, so `replay` and the lab no longer take one, and files of earlier versions cannot be read.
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

- 00b75ed: Upgrade zod to 4.6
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
  - @heygrady/hexagonoids-environment@0.1.0
