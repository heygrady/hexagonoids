# @heygrady/hexagonoids-demo

Headless training and replay tooling for NEAT on hexagonoids.

## Commands

Run all commands from repo root:

```bash
yarn workspace @heygrady/hexagonoids-demo build
```

### Baseline mode (no evolution)

Scores `doNothingAgent` and `randomAgent` over a shared seed pack.

```bash
yarn workspace @heygrady/hexagonoids-demo demo baseline
```

Example with options:

```bash
yarn workspace @heygrady/hexagonoids-demo demo baseline \
  --evaluationSeedsPerOrganism 4 \
  --baseSeed session04-eval-v1 \
  --maxTicks 1500 \
  --dtMs 33
```

### Train mode

Runs evolution and writes files: `best-<method>.json`, the best network of each generation in `genomes/`,
and `generations-log.jsonl`. The first generation is number 1. The same options and the same `--baseSeed`
give the same networks again.

The default method is HyperNEAT, because it starts learning in the first
generation or two. DES-HyperNEAT scored about the same on average, but it often
needs 5 to 30 generations before fitness rises above zero, and an occasional run
stops early without learning. If that happens, try another `--baseSeed` or raise
`--earlyStopPatience`.

```bash
yarn workspace @heygrady/hexagonoids-demo demo train
```

Example with options:

```bash
yarn workspace @heygrady/hexagonoids-demo demo train \
  --method NEAT \
  --populationSize 64 \
  --iterations 90 \
  --earlyStopPatience 18 \
  --evaluationSeedsPerOrganism 4 \
  --baseSeed session04-train-v1 \
  --maxTicks 1500 \
  --dtMs 33 \
  --outputDir .artifacts/manual
```

### Exam mode

Says how well a trained network really plays. It flies whole games, with all of its ships, on games that no
training run has seen. A pilot that does nothing and one that presses random buttons fly the same games, to
compare with. Use this to judge a change to training. The training score cannot: it changes when you change it.

```bash
yarn workspace @heygrady/hexagonoids-demo demo exam .artifacts/manual/best-NEAT.json
```

`--games <int>` sets the number of games (default 100, a few seconds for each network), and `--seed <name>`
gives other games. A game stops after ten minutes, because a good pilot can fly for longer. The number after ±
is the margin of error: with 100 games it is 4 to 10% of the points.

### Replay mode

Loads a saved network and runs one simulation. The file says which method made it. A file that an older
version of this package wrote cannot be read: train a new one.

```bash
yarn workspace @heygrady/hexagonoids-demo demo replay \
  --path packages/hexagonoids-demo/.artifacts/session04/neat/best-NEAT.json \
  --seed replay-1 \
  --maxTicks 1500 \
  --dtMs 33
```

### Help

```bash
yarn workspace @heygrady/hexagonoids-demo demo --help
```

### Benchmarking

```bash
yarn workspace @heygrady/hexagonoids-demo bench test/training.performance.bench.ts
```

For a CPU profile of a training run, see [docs/profiling.md](docs/profiling.md).

### Scenario bank

`demo scenarios` rebuilds the saved moments that agents train on, from the games of agents that
`demo lab` trained. See [docs/scenario-bank.md](docs/scenario-bank.md) first: the default size would
shrink the bank.

## In code

`createTraining` gives an `EvolutionSession` of
[`@neat-evolution/evolution-session`](https://github.com/heygrady/neat-js/tree/main/packages/evolution-session)
with the settings that suit this game. It works in Node and in a browser. Without `createWorker` it trains
in the thread that calls it.

```ts
// train.ts
import { createTraining, defaultProfile } from '@heygrady/hexagonoids-demo'

const training = createTraining({
  profile: { ...defaultProfile.config, populationSize: 32, maxTicks: 256 },
  onGeneration: ({ number, champion }) => {
    console.log(number, champion.fitness.toFixed(3))
  },
})
await training.evolve({ generations: 3 })
```

In a browser, give it a worker file, or the page stands still while it trains. The site's Observe mode does
that in `apps/hexagonoids/src/components/hexagonoids/modes/training/`.

## Notes

- `baseline` and `train` share core numeric options (`--maxTicks`, `--dtMs`,
  `--evaluationSeedsPerOrganism`, `--baseSeed`, `--method`).
- `train` additionally accepts evolution options (`--populationSize`,
  `--iterations`, `--secondsLimit`, `--earlyStopPatience`, `--threadCount`,
  `--logInterval`, `--outputDir`).
- `replay` uses replay-specific options (`--path`, `--seed`, `--maxTicks`,
  `--dtMs`).
