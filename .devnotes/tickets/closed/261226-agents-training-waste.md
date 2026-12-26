---
title: Work and memory that training wastes
status: closed
track: agents
created: 2026-12-26
updated: 2026-12-26
---

A training should not do work, or hold memory, that nobody uses. This looked at a generation of the arena's
pilots, which fly together, and at the trials of the heroes.

## Where the time of a generation goes

From a CPU profile of 8 generations in one thread, each goal going on from 25 generations, before the change:

| Part                                         | miner | hunter | generalist |
| -------------------------------------------- | ----- | ------ | ---------- |
| Finding collisions                           | 26%   | 24%    | 23%        |
| What the pilots see (`encodeGameState`)      | 19%   | 19%    | 19%        |
| The rule-based pilot in the person's place   | 12%   | 11%    | 11%        |
| Moving everything                            | 11%   | 11%    | 11%        |
| Cleaning up memory                           | 5%    | 6%     | 5%         |
| The networks themselves                      | 1%    | 1%     | 1%         |

There are about 73 rocks on the globe, 8 ships and 4 bullets, and each step compared them all.

## What changed

- **Collisions** read the places of the rocks from one list of numbers.
- **The rule-based pilot** finds the nearest rock while it looks at them, and does not sort them all.
- **The training commands in Node** limit the room for new objects in each worker.

8 generations and 6 trials of each goal, in billions of processor instructions. The checkpoints, heroes and points were the
same to the last bit:

| Goal       | Before | Now   | Less |
| ---------- | ------ | ----- | ---- |
| miner      | 158.5  | 130.9 | 17%  |
| hunter     | 96.9   | 82.9  | 14%  |
| generalist | 97.6   | 83.2  | 15%  |

With two workers, 30 generations of generalists took 374 MB at the peak instead of 620 MB, and 20 generations of
tic-tac-toe 407 MB instead of 712 MB. The limit costs 2 to 7% more instructions.

## What did not help

- To work out only once for each move when its thrust begins (`lookAhead.ts`): no difference.
- The checkpoint is read once after each lesson already, and not in every generation.

## Done when

- [x] The largest parts of a generation are known, for all three goals.
- [x] What can go without changing a result is gone.

## Log

- 2026-12-26: filed, measured and built. Done.
