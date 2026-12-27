# @heygrady/hexagonoids-demo

Trains agents for hexagonoids without drawing the game, and measures how well they play. What an agent sees
and does is in [the environment's docs](../hexagonoids-environment/docs/encoding.md), and what gives points is in
[what a pilot is rewarded for](../hexagonoids-environment/docs/goals.md).

Run all commands from the root of the repo. Build once first:

```bash
yarn workspace @heygrady/hexagonoids-demo build
```

`demo --help` lists every option.

## Train

```bash
yarn workspace @heygrady/hexagonoids-demo demo train --seconds 120 --outputDir .artifacts/manual
```

Starts from nothing, with a worker for each core but one. It writes `best-<method>.json`, the best network of
the last generation, the best one of every generation in `genomes/`, and `generations-log.jsonl`. The same
options and the same `--seed` give the same networks again.

`--goal` says what the agents are trained for: `miner` (the default) shoots rocks, `hunter` shoots down ships, and
`generalist` plays for the scoreboard of the arena. A generation flies together in the arena, as opponents of each other. With `--alone`,
each network flies alone with the rocks, as in observe mode. The score of a network is what a flight is worth for its
goal until the first crash, on average over `--games` flights. The next generation gets other games. One flight is mostly luck,
so the best score of a generation is too high. Use the exam to say how good a network is.

## Exam

```bash
yarn workspace @heygrady/hexagonoids-demo demo exam .artifacts/manual/best-NEAT.json
```

Plays rounds of the arena without opponents, with all ships, that no training run has seen. Three pilots play the same games, to compare
with: one does nothing, one presses random buttons, and one is the rule-based pilot of the arena. The number
after ± is the margin of error: with 100 games it is 4 to 10% of the points. A game stops after ten minutes, because
a good pilot can fly for longer.

`--games <int>` sets the number of games (default 100, a few seconds for each network), and `--seed <name>` gives
other games. With `--others 4` they are against four rule-based pilots.

## Replay

Plays one game with a saved network. The file says which method made it. A file that an older version of this
package wrote cannot be read: train a new one.

```bash
yarn workspace @heygrady/hexagonoids-demo demo replay .artifacts/manual/best-NEAT.json --seed replay-1
```

## Benchmarks

```bash
yarn workspace @heygrady/hexagonoids-demo bench test/training.performance.bench.ts
```

For a CPU profile of a training run, see [docs/profiling.md](docs/profiling.md).

## In code

`createTraining` gives an `EvolutionSession` of
[`@neat-evolution/evolution-session`](https://github.com/heygrady/neat-js/tree/main/packages/evolution-session)
with the settings that suit this game. It works in Node and in a browser. Without `createWorker` it trains
in the thread that calls it.

```ts
// train.ts
import { createTraining } from '@heygrady/hexagonoids-demo'

const training = createTraining({
  onGeneration: ({ number, champion }) => {
    console.log(number, champion.fitness.toFixed(0))
  },
})
await training.evolve({ generations: 3 })
```

In a browser, give it a worker file, or the page stands still while it trains. The site does that in
`apps/hexagonoids/src/components/hexagonoids/training/`, for observe mode and for the pilots of the arena.
