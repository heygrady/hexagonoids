# @heygrady/tictactoe-demo

Evolves neural networks that play tic-tac-toe, and lets you play against them. The tic-tac-toe page of
the app and the command line both use it.

Several populations learn, each on its own. Their networks play matches, and those that the best ones lose
come back ([@heygrady/tournament-strategy](../tournament-strategy/README.md)). Every 10 generations, the
champions of all populations play the same new matches, and the one that loses the fewest is your opponent.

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

Training stops after 200 generations, or when you press Ctrl+C. It then saves the champion in
`best-NEAT.json`. To train with another algorithm, change `algorithm` in `src/championFile.ts`.

## In an app

Write one worker file. This is all of it:

```ts
// train.worker.ts
import { serveTraining } from '@heygrady/tictactoe-demo'

serveTraining()
```

Then create a `Training`:

```ts
// main.ts
import { Worker } from 'node:worker_threads' // leave this line out in a browser

import { InteractiveGame, Training } from '@heygrady/tictactoe-demo'
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

const training = new Training({
  algorithm: 'NEAT',
  createWorker: () =>
    new Worker(new URL('./train.worker.ts', import.meta.url)), // a browser needs { type: 'module' }
  onGeneration: (generation) => console.log(generation),
})
await training.evolve(100)

const game = new InteractiveGame()
if (training.champion !== undefined) {
  game.setAIExecutor(championExecutor(algorithms.NEAT, training.champion))
}
```

| Option             | What it does                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `algorithm`        | `NEAT`, `CPPN`, `HyperNEAT`, `ES-HyperNEAT` or `DES-HyperNEAT`. `NEAT` and `CPPN` play best |
| `hiddenActivation` | the activation of hidden neurons. Left out, it is the library's                            |
| `createWorker`     | starts a worker. Without it, everything runs in this thread                               |
| `populations`      | how many populations learn, each in its own worker. 4, or fewer on a small machine        |
| `seed`             | the same seed gives the same champion                                                     |
| `saved`            | what `training.saved` was earlier, to go on from there. `training.ignored` says if it could not |
| `onGeneration`     | called when all populations have finished a generation                                    |

`training.evolve(generations)` trains more. `training.champion` is the strongest network so far, and
`training.generation` counts all generations. `training.stop()` ends it at once, and
keeps the last champion and its populations. That loses 10 generations at most.

`InteractiveGame` is one board with a person on one side and a network on the other. It tells its
listeners about moves and about the end of the game.

## License

MIT. See [LICENSE](../../LICENSE).
