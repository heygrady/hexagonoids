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
- [x] An agent sees other ships: how close they are, how soon they hit it, and where to aim.
- [x] A network can fly a ship in the arena, with hands as slow as a person's: it decides ten times a second,
      presses 100 to 165 ms later, shoots at most once in 0.6 seconds, and its aim at ships is off.
- [x] Three goals make a hunter, a miner and a generalist that fly in a natural way and that a person can beat.
- [ ] The three populations train, and the arena takes its pilots from them.
- [ ] Points after 1, 2, 5 and 10 minutes from nothing are measured in a browser, with frames per second and the
      longest pause on the page.
- [ ] NEAT, CPPN and HyperNEAT are compared for the same computing time, once HyperNEAT and CPPN have settings of
      their own. Until then all three populations use NEAT.
- [ ] It is decided what a player meets in the first minute.

## What the arena needs from the app

- `useGameLoop.ts` makes every opponent with `createRulePilot(engine.rng)`. That becomes
  `createHeroPilot(pick, createRulePilot(engine.rng), engine)`. `pick` gives the newest network, or nothing while there is
  none. A ship takes a new one each time it comes back.
- One place that trains the three populations while the arena is open, and keeps their heroes for `pick`.
- `championExecutor(algorithms[method], champion)` makes a network of a champion. Observe mode does this already.

## How many workers

"One core stays free" is the plan. The numbers speak for fewer
([measured in Node](../../projects/03-hexagonoids-training/README.md#how-fast-it-trains), 14 cores):

| Workers | Generations a minute | Memory of the workers |
| ------- | -------------------- | --------------------- |
| 4       | 195                  | 0.6 GB                |
| 6       | 273                  | 0.9 GB                |
| 13      | 330                  | 2 GB                  |

**Proposal: half of the cores, and at most six.** That is 83% of the learning, for less than half of the memory and of the
computer. The owner decides.

## Open question

Whether a returning visitor goes on with their own population, saved in their browser.

## Log

- 2026-12-25: filed. The first item is done, with the training project.
- 2026-12-25: the three pilots fly, and are measured in
  [the project](../../projects/03-hexagonoids-training/README.md#pilots-for-the-arena). Agents did not dodge before, because
  their inputs did not say what was about to hit them.
- 2026-12-25: training runs faster: a hunter and a generalist learn in half the time, a miner in four fifths. The first version
  for the page is written, but not merged yet.
