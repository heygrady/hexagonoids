# @heygrady/hexagonoids-telemetry

## 0.1.0

### Minor Changes

- a436e81: The arena can be on other worlds: each one that you win in the campaign is open there from then on. Envoys of all worlds meet you, by the
  rules of Home. The globe behind the menu shows the world that you choose, and a high score knows its world.

  The events of a population have no `fresh` any more, and a game has no `population`. The pilots are always those that go on from visit to
  visit.

- A new game: the campaign. It goes through ten worlds, the weakest pilots first, and each is full of
  them. The player chooses how much rock there is. A round is won with
  more points than all pilots of the world together, and two of three rounds open the next world. The camera flies there over the map. The
  browser remembers how far you are. At the end stand all ten worlds with the points of both sides, and there is a list of high
  scores for whole campaigns.

  For code that uses the engine: `startWithCountdown` lets the first round begin with 3, 2, 1, and `startNextGame` plays three more rounds in the
  same world.

  A new round no longer takes the points and the lost ships of the opponents. Both start again when one loses its fourth ship. `roundPoints` of a
  player, and `made` in `state.rounds`, are what it has made in one round.

- a6ae2ef: The pictures of each ten seconds say if music played. The report compares how many were left out with music and without.
- 86a5884: Local play sessions leave a record: generations, lessons, deaths, rounds, rocks and frames. `astro dev` keeps it on this
  computer, and so does a build that was made with `LOCAL_TELEMETRY=1`. A normal build has nothing of it. A browser that a program drives
  records nothing either, unless the variable is `all`.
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

- c704fbc: "Opponents" goes from 0 to 10, and "Play" is gone from the menu. With 0 you are alone on the whole globe, for three rounds. There are
  more and more rocks while you live: each minute brings as much again as there was at the start. Each round begins with the amount that
  you chose. After a round the camera pulls back until
  you see the whole globe. The top right has your earlier rounds, and the result has your best game. High scores has one list for games
  alone and one for games with opponents. Old scores of Play are not kept.

  For code that uses the engine: `startArena` with 0 opponents takes the place of `restartGame`, and `state.rockGrowth` says how much rock
  comes on top in a minute. The game mode `single` is gone, and so are the waves: `supplyRocks`, `spawnWave`, `returnLostRocks`, `waveSize`,
  `ROCK_RANGE`, `ROCK_AIM_SPREAD`, the `WAVE_*` constants and the `wave` of a player. `fillGlobe` and `rockAmount` are new.

  Training with `alone`, observe mode and `demo exam` fly in this game too, so their scores do not compare with older ones.

- Updated dependencies [86a5884]
  - @heygrady/telemetry@0.1.0
