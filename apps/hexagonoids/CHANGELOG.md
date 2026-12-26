# @heygrady/hexagonoids-app

## 0.4.0

### Minor Changes

- cfc5e5b: Add the arena: a game with 2 to 10 other ships, which shoot at you and at each other. Shooting one down is worth
  1000 points. The other ships come in seven shapes, another mix in each game. The arena has high scores of its own.

  For code that uses the engine: `startArena` starts such a game, and `createOpponentPilots` presses the keys of the
  opponents. A `Pilot` is one function that sees the game and gives keys, so a trained agent can take the place of
  `createRulePilot`. `restartGame` now removes all players, not only the one it starts.

- 2d63d3f: Draw the game with Babylon Lite in place of Babylon.js. The page downloads 223 kB of JavaScript, down from 603 kB, and a
  frame takes half the work. The game needs a browser with WebGPU now, and says so in one that has none. During a pause
  and out of view it draws nothing.
- ad036e6: Add a main menu, a settings screen with sound on or off, and a list of the best 10 scores. Esc pauses the
  game, and so does going to another window or tab.
- b3d04e3: Add sounds for flying, shooting, breaking rocks and losing a ship. Audio loads with the first key press. If it cannot, the game goes on in silence.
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

- 3f30050: The tic-tac-toe opponent gets much stronger. After about 100 generations it usually cannot be beaten, and the page says so when that is a fact. "Use Best Opponent" is gone: you always play the strongest network. Opponents saved by an earlier version are ignored, and training starts fresh. Each method starts with the activation function that neat-js uses for it. You can play right away, against an opponent that is not trained yet, and a slow method no longer holds up the settings.

### Patch Changes

- d199f39: Rocks and lit cells no longer vanish in the corners of the screen while a part of them is still in view.
- 58455e5: The crash check turns the ship to its heading now. It used the heading of one frame earlier.
- 9912c72: A shot scores even if the ship that fired it crashed before it hit. Once the game is over, the score is final.

  A bullet has the `playerId` of the player who fired it, in place of `ownerId`, the ship. In training, `landShots()` lets the shots that are still in the air land after the last crash, and they count.

- aa3b537: Training uses the new defaults of neat-js, which were tested, where it had copies of the old ones. What is still set here is the output activation. In tic-tac-toe, the three HyperNEAT methods can now give a link a negative weight, and `allActivations` is gone. Networks of the older version read their inputs differently, so saved genomes are refused with an error, and saved opponents are ignored. Train new ones.
- 28ebbe1: Both games use evolution-session 0.5. Networks that an earlier version saved are refused, because they no longer mean the same. In tic-tac-toe a saved opponent starts again. Training takes less time, above all with DES-HyperNEAT and ES-HyperNEAT.
- a634808: A ship crashes when its outline touches the outline of a rock, wherever it is. Near the 180-degree line and the poles, a near miss could count as a crash and a real crash could be let off.
- 820888d: Ships, rocks, bullets and digits keep their colours for the whole game. The first explosion or new digit used to delete the
  material that they share. After that they were lit in another way, and a ship or rock that came later had a different tint.
- 2f3bd89: Observe mode and tic-tac-toe train with half the workers, and close them when a training is done. Tic-tac-toe also saves the progress of a training that you stop halfway. Opponents saved by an earlier version are ignored, and training starts fresh.
- Updated dependencies [e989e40]
- Updated dependencies [9eb7ef0]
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
- Updated dependencies [e3acbaf]
- Updated dependencies [cf80302]
- Updated dependencies [d819d41]
- Updated dependencies [6ef0232]
- Updated dependencies [d819d41]
- Updated dependencies [f57b8d9]
- Updated dependencies [8a821b1]
- Updated dependencies [242ec5e]
- Updated dependencies [3f30050]
- Updated dependencies [3f30050]
- Updated dependencies [011faaf]
- Updated dependencies [00b75ed]
  - @heygrady/hexagonoids-engine@0.1.0
  - @heygrady/hexagonoids-environment@0.1.0
  - @heygrady/hexagonoids-demo@0.1.0
  - @heygrady/tictactoe-demo@0.3.0
  - @heygrady/tictactoe-environment@0.2.0

## 0.3.4

### Patch Changes

- 475dadb: Fix population switching race condition that caused wrong algorithm data to be saved to IndexedDB
- 6defccb: Upgrade all @neat-evolution packages to latest versions (0.3.5 core, 0.6.2
  algorithms, 0.5.2+ environment/evaluator)
- Updated dependencies [6defccb]
  - @heygrady/tictactoe-demo@0.2.1
  - @heygrady/tictactoe-environment@0.1.2

## 0.3.3

### Patch Changes

- 79d2ac7: Restore extractModulePath function for proper production builds - the previous refactor broke module loading in production by removing the code that extracts bundled filenames from Vite's glob imports

## 0.3.2

### Patch Changes

- 87709c2: Improve tic-tac-toe experiment page with comprehensive technical details about NEAT training, Swiss tournaments, Glicko-2 ratings, board canonicalization, and links to blog post and repository

## 0.3.1

### Patch Changes

- 1312d28: Remove unused dependencies (tictactoe-game, @neat-evolution/evolution)
- 1312d28: Improve reset button styling and generations slider UX in SettingsPanel
- 1312d28: Simplify vite glob import using ?url query parameter
- Updated dependencies [1312d28]
- Updated dependencies [1312d28]
- Updated dependencies [1312d28]
  - @heygrady/tictactoe-demo@0.2.0
  - @heygrady/tictactoe-environment@0.1.1

## 0.3.0

### Minor Changes

- 6bb78fc: Add tic-tac-toe experiment with NEAT AI training UI
  - Implement interactive tic-tac-toe board with multiple AI opponents
  - Add training visualization with live statistics
  - Configure Vite for @neat-evolution worker module compatibility
  - Improve game engine pool system and shared infrastructure

### Patch Changes

- Updated dependencies [6bb78fc]
- Updated dependencies [6bb78fc]
  - @heygrady/h3-babylon@0.1.1
  - @heygrady/tictactoe-game@0.1.0
  - @heygrady/tictactoe-environment@0.1.0
  - @heygrady/tictactoe-demo@0.1.0

## 0.2.0

### Minor Changes

- 09dbb71: Refactor the h3-babylon functions to a new package

### Patch Changes

- Updated dependencies [09dbb71]
  - @heygrady/h3-babylon@0.1.0

## 0.1.0

### Minor Changes

- f545835: Configuring changesets and vercel

### Patch Changes

- c94b409: update title
- 059d5ea: enable astro vercel
