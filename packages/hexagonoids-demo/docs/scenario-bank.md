# Building the scenario bank

The bank is the set of saved moments that agents train on: `src/data/scenarioBank.js`, a generated file
with 1,024 of them. What a scenario is, and how an agent plays one, is in
[the environment's docs](../../hexagonoids-environment/docs/scenarios.md).

## Command

Train some agents first (`demo lab`), because the moments come from their games. Then, from the repo
root:

```bash
yarn workspace @heygrady/hexagonoids-demo demo scenarios \
  --max-labs 12 \
  --count-per-source 512 \
  --max-games 512 \
  --panel-max 16 \
  --panel-scout-count 256 \
  --final-count 1024 \
  --seed my-seed
```

- **Always give `--final-count`.** The default is 200, which would shrink the bank.
- **Take many moments from each agent.** Most of them are near-copies and are dropped. With
  `--count-per-source 128` only 644 different ones were left, too few for the bank.
- **`--dry-run`** lists the agents it would use, and stops.
- **`--output <path>`** writes somewhere else, so you can compare before you replace the bank.
- **`--report <path>`** also writes a JSON report about every choice.

The current bank is mixed in unless you give `--no-merge-existing`. The other options and their defaults
are in `src/features/scenarios/options.ts`.

An agent can only be used if it has the same number of inputs and outputs as today's agents.

## After a change to what agents see

Agents and moments from before the change are no use after it. Start again from nothing:

1. Train agents without the old bank: `demo lab` with a profile that has `scenarioMode: false`. Use more
   than one method, and more than one run of each, so that the judges differ. Give each run its own
   `--baseSeed`: the same seed trains the same agents.
2. Build the bank from only those agents: `--no-merge-existing`, and a `--lab-root` with no older runs.

The agents behind today's bank were trained this way, after
[agents were told the wrong directions](../../../.devnotes/tickets/closed/261225-agents-bearing-drifts.md).
They are three runs of HyperNEAT and three of NEAT, 50 generations each. Training took 13 minutes on six
threads.

The bank itself was built again with them after
[the rules for rocks changed](../../hexagonoids-engine/docs/rocks.md), with the seed `rocks-v7`. There are
fewer rocks in the world now, so more moments are near-copies: 512 from each agent left only 966 different
ones, and it took 768 (`--count-per-source 768 --max-games 768`). The agents learned under the old rules, so
build the bank once more after the next training.

## What the command does

1. **Finds agents** in `.artifacts/lab/`, newest runs first.
2. **Plays games with them.** Each time a ship crashes, or shoots a rock, it goes back `--rewind` ticks
   and saves that moment. `--kill-ratio` sets the share of moments that led to a hit.
3. **Drops hopeless moments**, where the ship dies at once whatever it does.
4. **Picks a panel of judges**: agents that fail in different ways, plus some of the best.
5. **Lets every judge play every moment**, and notes who failed. A moment that splits the judges is more
   interesting than one that all of them fail or all of them survive.
6. **Merges near-copies**, which failed the same judges in the same kind of situation.
7. **Chooses the final set.** Moments are grouped by which of the eight directions around the ship hold
   a rock. A layout counts as the same one however the ship is turned, which gives 36 groups. Each group
   gets an equal share, split between crashes and hits, with few and many rocks. A group with too few
   borrows from groups that differ by one direction. Any places left go to the most interesting moments.
8. **Writes the file**, packed and compressed.

## Why the groups matter

Without them the bank fills up with the common layouts, such as three or four directions with a rock in
them. An agent would then hardly ever train on an open field or on being surrounded.

## A limit to know about

A bullet lives for 0.9 seconds, about 27 ticks. The default `--rewind` is 20. So a moment saved before a
hit can already have the winning bullet in the air. That bullet does not count for the agent's score.
A check that the winning shot comes after the start was planned and never built.
