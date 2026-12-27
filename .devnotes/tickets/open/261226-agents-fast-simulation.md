---
title: Simulate training flights in WebAssembly
status: open
track: agents
created: 2026-12-26
updated: 2026-12-26
---

Pilots learn from simulated flights, and flights are nearly all of the cost. A first version in Rust exists, for Node and for WebAssembly. It copies the
game as it was on 2026-12-24 (commit `91503214`). This ticket says what has changed since then, what to move, and how to know that it is right.

## What to start from

The newest game, and not `91503214` or `feat/neat-agent`. Of the engine and the environment, 102 files have changed since then:

- **How pilots train.** `scenarios/` and `curriculum/` are gone. `flyTogether` replaces them: ten pilots fly in one world as each other's opponents, with
  a rule-based pilot in the place of the person. A pilot that crashes makes room for the next.
- **What they are scored for.** `goals.ts` has a hunter, a miner and a generalist. `dodging.ts` finds the moments before a crash and replays them.
- **Where to look.** In `packages/hexagonoids-environment/src/`: `evaluation/flyTogether.ts`, `evaluation/dodging.ts`, `evaluation/goals.ts`,
  `evaluation/flightRecorder.ts` and `encoding/`.
- **What they see.** 30 numbers and not 90: `encoding/layout.ts`. Two of them say where to aim, and one group how soon something hits.
- **Rocks.** There are no waves any more. A globe has a number of rocks and gets it back: `rock/globeRocks.ts`.
- **Worlds.** The radius is a value of the game, not a constant. There are eleven worlds.
- **Opponents.** They come in, leave and come back, and shots hit ships.

Movement, guns, and the sizes, speeds and values of rocks are the same as in the first version. So is the packed network, but for its 30 inputs.

## What to move

A profile of training a hunter for 60 generations from nothing, two workers, in Node (2026-12-26). The share of the time that a worker is busy:

| Part | Share |
| --- | --- |
| Finding what hits what | about 25% |
| What a pilot sees, and where it aims | about 25% |
| Moving ships, rocks and shots | about 20% |
| Looking ahead for the way out of a crash | about 10% |
| The networks | about 7%, more once they have grown |

Breeding took less than a second on the main thread, in 21 seconds. So the whole flight has to move, with the senses and the network. A world of ten pilots should
cross the border twice: networks, settings and a seed go in, and what each pilot did comes out. A call for each step would eat the gain.

## The contract

The same input and output as `flyTogether`, so that nothing above it knows which one ran:

- **In:** a packed network for each pilot, the world, seats, steps, step length, start speed, and a seed.
- **Out:** the list of `GameMetrics` for each pilot, and its close calls.
- Scores, goals and gates stay in TypeScript. They change often and cost nothing.
- Without WebAssembly, or for a network that cannot be packed, it runs in TypeScript as today.
- In the page it runs in the workers, never on the main thread.
- Saved populations stay as they are.

## How two versions of one game stay the same

The page plays the TypeScript engine, and its rules change nearly every day. A pilot that learned by other rules flies badly in the page, and nothing would say so.
So TypeScript is the original:

- Constants are written to Rust from `constants.ts` by a script, not typed again.
- One test runs both with the same seed and the same keys, and compares every ship, rock and shot after each step, for short flights on Home, on Pale and on Magnus.
- One test compares what a pilot sees, number by number.
- One test flies 1,000 long flights with the rule-based pilot in both. Points, time and causes of death have to agree within what chance allows.
- They run with all other tests. A change of the rules that is made on one side only fails.

If the rules come to rest one day, Rust can become the original and the page can use it too. That is a decision of its own.

## Done when

- [ ] The tests above pass.
- [ ] The gain is measured on whole generations, for a young and for an old population, in Node and in the page.
- [ ] The page still draws 120 pictures a second while pilots train.
- [ ] A build without Rust installed works, so that anybody can work on the game.
- [ ] Populations that learned with it are as good in the page as in training.

## Log

- 2026-12-26: filed, with the profile, after reading the first version.
