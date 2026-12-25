# @heygrady/tictactoe-demo

Evolves neural networks that play tic-tac-toe, and lets you play against them. The tic-tac-toe page of
the app and the command line both use it.

Networks get better by playing: against each other, against earlier champions, and against the
built-in players. [@heygrady/tournament-strategy](../tournament-strategy/README.md) turns those matches
into ratings, and [@heygrady/tictactoe-environment](../tictactoe-environment/README.md) plays them.
[`EvolutionSession`](https://github.com/heygrady/neat-js/tree/main/packages/evolution-session) runs the
evolution in workers.

## Installation

This package is hosted on [GitHub Packages](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry). You'll need to configure your package manager to use the GitHub Packages registry for the `@heygrady` scope.

### Yarn (v2+)

Add to your `.yarnrc.yml`:

```yaml
npmScopes:
  heygrady:
    npmAlwaysAuth: true
    npmRegistryServer: "https://npm.pkg.github.com"
```

Then install:

```bash
yarn add @heygrady/tictactoe-demo
```

### npm

Create a `.npmrc` file in your project root:

```
@heygrady:registry=https://npm.pkg.github.com
```

Then install:

```bash
npm install @heygrady/tictactoe-demo
```

## On the command line

From the root of this repo:

```bash
yarn workspace @heygrady/tictactoe-demo build
yarn workspace @heygrady/tictactoe-demo start # train
yarn workspace @heygrady/tictactoe-demo play  # play against the result
```

Training stops after 3 hours, after 150 generations without a better network, or when you press
Ctrl+C. It then saves the best network in `best-NEAT.json`. To train with another algorithm, change
`algorithm` in `src/championFile.ts`.

It also writes `normalization-ranges.json`: the lowest and highest scores it saw. Use them to choose
`normalizationRanges`.

## In an app

Write one worker file. This is all of it:

```ts
// train.worker.ts
import { createEnvironment } from '@heygrady/tictactoe-environment'
import { serveWorker } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

serveWorker({ algorithms: Object.values(algorithms), createEnvironment })
```

Then create a training. `createTraining` returns an `EvolutionSession`:

```ts
// main.ts
import { Worker } from 'node:worker_threads' // leave this line out in a browser

import { createTraining, InteractiveGame } from '@heygrady/tictactoe-demo'
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

const training = createTraining({
  algorithm: 'HyperNEAT',
  createWorker: () =>
    new Worker(new URL('./train.worker.ts', import.meta.url)), // a browser needs { type: 'module' }
  onGeneration: ({ number, champion }, { rating }) =>
    console.log(number, champion.fitness, rating),
})
await training.evolve({ generations: 5 })

const game = new InteractiveGame()
const best = training.checkpoint?.best
if (best != null) {
  game.setAIExecutor(championExecutor(algorithms.HyperNEAT, best))
}
```

| Option                                           | What it does                                                     |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| `algorithm`                                      | `NEAT`, `CPPN`, `HyperNEAT`, `ES-HyperNEAT` or `DES-HyperNEAT`   |
| `hiddenActivation`                               | the activation of hidden neurons, `GELU` when left out           |
| `environment`                                    | who the networks play and how a game is scored                   |
| `strategy`                                       | the tournament, and how much each part counts for the fitness    |
| `onGeneration`                                   | called after each generation, with the rating of its champion    |
| `createWorker`, `threads`, `population`, `seed`  | passed on to the session                                         |
| `checkpoint`                                     | what `training.checkpoint` returned earlier, to go on from there |

The defaults are in `src/configDefaults.ts`. What a session does with a checkpoint that it cannot use,
and how it stops, is in
[its README](https://github.com/heygrady/neat-js/tree/main/packages/evolution-session).

`InteractiveGame` is one board with a person on one side and a network on the other. It tells its
listeners about moves and about the end of the game.

## License

MIT. See [LICENSE](../../LICENSE).
