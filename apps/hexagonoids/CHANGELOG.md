# @heygrady/hexagonoids-app

## 0.4.0

### Minor Changes

- c704fbc: "Opponents" goes from 0 to 10, and "Play" is gone from the menu. With 0 you are alone on the whole globe, for three rounds. There are
  more and more rocks while you live: each minute brings as much again as there was at the start. Each round begins with the amount that
  you chose. After a round the camera pulls back until
  you see the whole globe. The top right has your earlier rounds, and the result has your best game. High scores has one list for games
  alone and one for games with opponents. Old scores of Play are not kept.

  For code that uses the engine: `startArena` with 0 opponents takes the place of `restartGame`, and `state.rockGrowth` says how much rock
  comes on top in a minute. The game mode `single` is gone, and so are the waves: `supplyRocks`, `spawnWave`, `returnLostRocks`, `waveSize`,
  `ROCK_RANGE`, `ROCK_AIM_SPREAD`, the `WAVE_*` constants and the `wave` of a player. `fillGlobe` and `rockAmount` are new.

  Training with `alone`, observe mode and `demo exam` fly in this game too, so their scores do not compare with older ones.

- ead7984: The other ships in the arena learn while you play. There are three populations: hunters, miners and generalists. They evolve
  from nothing in your own browser. A ship that comes back gets the newest pilot. Until there is one, a rule-based pilot flies.

  The populations are saved in the browser, and go on at the next visit. "Reset population" in the settings starts over,
  and keeps the old ones under other names.

  The bottom right shows how many generations they have evolved, and what a pilot makes on average with its four ships. The training
  takes half of the cores, and at most six.

  Observe mode trains on the same workers, with other random numbers on each visit. `createTraining` accepts `workers`, so that
  several populations can share them.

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

- 2f09952: The arena shows the points of all opponents, small, at the top right. The lights of the globe colour them as they colour the score. A
  line is dimmer while its ship is away.

  A game has three rounds, and no key is needed in between. After the last crash the camera glides to the best pilot, the
  points open up into the result of the round, and then it counts down to the next one. From four
  seconds after the crash on, a press of thrust, fire, Enter or a tap goes on at once.

  After the third round, and after a game of Play, everything else leaves the screen and the world gets dim. What is left is the score of
  the game, and what to do next. In the arena that score is the points of all rounds together. Below it are the three rounds, with
  the best of the others, and what the AI has learned.

  Keys that you still press after your last crash do nothing for four seconds. So they do not start the next game either, and do not
  change the letters of a new high score.

  The menu starts on the game that was played last, and one press flies again after a new high score, too.

- a436e81: The arena can be on other worlds: each one that you win in the campaign is open there from then on. Envoys of all worlds meet you, by the
  rules of Home. The globe behind the menu shows the world that you choose, and a high score knows its world.

  The events of a population have no `fresh` any more, and a game has no `population`. The pilots are always those that go on from visit to
  visit.

- cfc5e5b: Add the arena: a game with 2 to 10 other ships, which shoot at you and at each other. Shooting one down is worth
  1000 points. The other ships come in seven shapes, another mix in each game. The arena has high scores of its own.

  For code that uses the engine: `startArena` starts such a game, and `createOpponentPilots` presses the keys of the
  opponents. A `Pilot` is one function that sees the game and gives keys, so a trained agent can take the place of
  `createRulePilot`. `restartGame` now removes all players, not only the one it starts.

- 2d63d3f: Draw the game with Babylon Lite in place of Babylon.js. The page downloads 223 kB of JavaScript, down from 603 kB, and a
  frame takes half the work. The game needs a browser with WebGPU now, and says so in one that has none. During a pause
  and out of view it draws nothing.
- d531a29: The camera leans ahead of a fast ship, so that you see 0.7 seconds of what comes up or down the screen, and not a quarter of a second. It still
  looks straight down on a slow ship.
- A new game: the campaign. It goes through ten worlds, the weakest pilots first, and each is full of
  them. The player chooses how much rock there is. A round is won with
  more points than all pilots of the world together, and two of three rounds open the next world. The camera flies there over the map. The
  browser remembers how far you are. At the end stand all ten worlds with the points of both sides, and there is a list of high
  scores for whole campaigns.

  For code that uses the engine: `startWithCountdown` lets the first round begin with 3, 2, 1, and `startNextGame` plays three more rounds in the
  same world.

  A new round no longer takes the points and the lost ships of the opponents. Both start again when one loses its fourth ship. `roundPoints` of a
  player, and `made` in `state.rounds`, are what it has made in one round.

- 4c0d904: Hunters and generalists of the arena learn to get out of the way of rocks. After each world, all of its networks get the same
  four close calls: moments of that world, two seconds before a ship hit a rock. A network loses points for those that it does not
  survive. After 500 generations, pilots hit a third fewer rocks and make a fifth more points.

  A `Goal` says with `closeCalls` whether it has them. The miner does not, because it learned to keep away from rocks.
  `flyTogether` has a new option, `onCloseCall`, and `getsAway` says whether a pilot survives such a moment.

  The saved pilots go on, because they see and do the same as before.

- ad036e6: Add a main menu, a settings screen with sound on or off, and a list of the best 10 scores. Esc pauses the
  game, and so does going to another window or tab.
- b3d04e3: Add sounds for flying, shooting, breaking rocks and losing a ship. Audio loads with the first key press. If it cannot, the game goes on in silence.
- 4c1e906: Add music behind the menus and the games. It begins with the first key press and never starts again. The settings have a switch for it. No sound
  of the game changes: the music goes down a little for them.
- 77c894f: Overseer is a new game: a world of 10, 30 or 60 pilots, and you fly through it. They do not see you, and nothing hurts you. Your
  shots do hit rocks and ships. Each pilot lives until something kills it, and then its population learns until the ship is back. So they
  get better while you watch, and shooting somebody gives that population its turn. V shows you the whole globe. New ships come in
  all over it, and you see them grow.

  It has no score and no end. When you leave, the world waits, and it goes on when you come back. Other numbers of ships and rocks change
  that world, and start no new one.

  For code that uses the engine: `setOpponents` changes how many opponents there are while a game goes on.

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

- 1bdb1a2: The other worlds, their moons and the sun hang in the sky behind the globe, in every mode. They are where the map has them, so they rise and set
  while one flies round. Halo has its rings in a game too.
- 82f27ff: The overseer can go to other worlds. V goes away from the ground in steps, and after the whole globe comes a map: the sun and eleven worlds
  on their orbits. Left and right fly from one to the next, thrust goes down to it, and V goes back. Each world goes on from where one
  left it, until the page closes. Five bare moons and rocks are there only to be seen.
- 86a5884: Local play sessions leave a record: generations, lessons, deaths, rounds, rocks and frames. `astro dev` keeps it on this
  computer, and so does a build that was made with `LOCAL_TELEMETRY=1`. A normal build has nothing of it. A browser that a program drives
  records nothing either, unless the variable is `all`.
- 3f30050: The tic-tac-toe opponent gets much stronger. After about 100 generations it usually cannot be beaten, and the page says so when that is a fact. "Use Best Opponent" is gone: you always play the strongest network. Opponents saved by an earlier version are ignored, and training starts fresh. Each method starts with the activation function that neat-js uses for it. You can play right away, against an opponent that is not trained yet, and a slow method no longer holds up the settings.
- 686cf7d: V shows more of the globe: twice as much, then all that there is to see of it, then the normal view again. It works in a game,
  in observe mode and in spawn debug. The game itself plays on as before.
- 2042a64: Most worlds have a light of their own kind. Brim is deep red, and Pale is silver. Cinder is a sunset of three colours. The colours of Deep drift round
  the globe, and Magnus has bands. Rust has a sharp edge between blue and red. Halo has the shadows of its rings, and Ultima has a night.

  Brim and Amber go round their planets. Every few minutes it gets dark there, while the planet is before the sun, and their shadows wander over
  Magnus and Halo. Ships, rocks and numbers stay as bright as before. Nothing changes on Home.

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

- 0c9363a: Nobody shoots you from off screen in the arena, so you see who hits you. Another ship is safe for two seconds when it comes in, as
  your own ship is.

  Pilots learn with the same rules. Time pays only near another ship, so they do not learn to hide. They aim better and shoot
  less, about 5 times a minute in place of 70. Saved populations of the older version are dropped, because their hands were others.

- 985a5b0: Every ship that is lost in the arena is worth a generation of learning, also on a slow computer. It catches up after the ships
  are back.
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
- Updated dependencies [b6103e1]
- Updated dependencies [e989e40]
- Updated dependencies [9eb7ef0]
- Updated dependencies [c704fbc]
- Updated dependencies [0c9363a]
- Updated dependencies [ead7984]
- Updated dependencies [3ad34f8]
- Updated dependencies [3dbc8f4]
- Updated dependencies [22d94e4]
- Updated dependencies [a436e81]
- Updated dependencies [cfc5e5b]
- Updated dependencies [9e3573a]
- Updated dependencies [e4ad5ab]
- Updated dependencies [f74e5c0]
- Updated dependencies
- Updated dependencies [4c0d904]
- Updated dependencies [dc3cd39]
- Updated dependencies [22f10dd]
- Updated dependencies [96e82e4]
- Updated dependencies [554c4ad]
- Updated dependencies [8b6b5b1]
- Updated dependencies [a56bc9a]
- Updated dependencies [6799aa4]
- Updated dependencies [060963c]
- Updated dependencies [c1eb2a6]
- Updated dependencies [2f99f01]
- Updated dependencies [68e3d95]
- Updated dependencies [9912c72]
- Updated dependencies [8d3e1b6]
- Updated dependencies [a6ae2ef]
- Updated dependencies [aa3b537]
- Updated dependencies [28ebbe1]
- Updated dependencies [e3acbaf]
- Updated dependencies [e3acbaf]
- Updated dependencies [cf80302]
- Updated dependencies [d819d41]
- Updated dependencies [77c894f]
- Updated dependencies [d44d4cb]
- Updated dependencies [729dfd9]
- Updated dependencies [6ef0232]
- Updated dependencies [d819d41]
- Updated dependencies [f64f1ae]
- Updated dependencies [77a2e3a]
- Updated dependencies [f57b8d9]
- Updated dependencies [209e3b7]
- Updated dependencies [5cf46a0]
- Updated dependencies [6fe7d1c]
- Updated dependencies [f1b339d]
- Updated dependencies [377599b]
- Updated dependencies [8a821b1]
- Updated dependencies [86a5884]
- Updated dependencies [242ec5e]
- Updated dependencies [3f30050]
- Updated dependencies [3f30050]
- Updated dependencies [46890a2]
- Updated dependencies [eb83140]
- Updated dependencies [011faaf]
- Updated dependencies [00b75ed]
- Updated dependencies [b76cd1f]
- Updated dependencies [3dbe6c3]
- Updated dependencies [ac6e035]
  - @heygrady/hexagonoids-demo@0.1.0
  - @heygrady/hexagonoids-engine@0.1.0
  - @heygrady/hexagonoids-environment@0.1.0
  - @heygrady/hexagonoids-telemetry@0.1.0
  - @heygrady/tictactoe-demo@0.3.0
  - @heygrady/tictactoe-environment@0.2.0
  - @heygrady/telemetry@0.1.0
  - @heygrady/astro-telemetry@0.1.0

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
