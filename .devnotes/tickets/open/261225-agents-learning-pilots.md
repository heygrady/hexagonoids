---
title: Opponents that learn while a person plays
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

The ships in the arena follow fixed rules today. The owner wants opponents that learn. The game ships no trained
agents, as observe mode does not: in each visitor's browser, agents start from nothing and get better while the
person plays. What is known about training them is in
[the training project](../../projects/03-hexagonoids-training/README.md).

## The design

- Three populations train in the background: a **hunter** in arena games, a **miner** for rocks and a
  **generalist** for the game's own score.
- When a ship is lost, it comes back with a pilot from the newest heroes: the best networks of a population's
  last generation.
- **Natural flying counts more than points.** A gun that never moves gets the most points and is no opponent.
- All training runs in web workers, and leaves one core for the game.
- **Give each population its own random numbers** with `rng.derive(name).toSeed()`. Text after a seed that came from
  `toSeed()` is ignored, and the three would be one population three times.

## Done when

- [x] A score that a better pilot gets more of: points until the first crash.
- [ ] An agent sees other ships. No input tells it about them today.
- [ ] A network can fly a ship in the arena, with hands as slow as a person's: it decides ten times a second, and
      presses 100 to 165 ms later.
- [ ] The three populations train, and the arena takes its pilots from them.
- [ ] Points after 1, 2, 5 and 10 minutes from nothing are measured in a browser, with frames per second and the
      longest pause on the page.
- [ ] NEAT, CPPN and HyperNEAT are compared for the same computing time, once HyperNEAT and CPPN have settings of
      their own. Until then all three populations use NEAT.
- [ ] It is decided what a player meets in the first minute.

## Open question

Whether a returning visitor goes on with their own population, saved in their browser.

## Log

- 2026-12-25: filed. The first item is done, with the training project.
