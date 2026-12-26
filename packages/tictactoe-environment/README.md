# @heygrady/tictactoe-environment

Tic-tac-toe as a task for neural networks: matches that can be played again exactly, and an exam that says
how good a player really is. [@heygrady/tictactoe-demo](../tictactoe-demo/README.md) trains with it.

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
yarn add @heygrady/tictactoe-environment
```

### npm

Create a `.npmrc` file in your project root:

```
@heygrady:registry=https://npm.pkg.github.com
```

Then install:

```bash
npm install @heygrady/tictactoe-environment
```

## The network

A network has 18 inputs and 9 outputs. The inputs are the 9 squares with its own pieces and the 9 squares
with the opponent's. The outputs are a number for each square, and the highest free one is its move. Boards
that are the same after a turn or a mirror look the same to it.

## Matches

```ts
// match.ts
import { createMover, playMatch } from '@heygrady/tictactoe-environment'

// Any network. This one likes the first free square.
const forward = () => [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1]
const player = createMover({
  forward,
  forwardBatch: (batch: ArrayLike<number>[]) => batch.map(forward),
})

// It starts, against somebody who takes any free square.
console.log(playMatch([player], { seed: 'any text', seat: 0 }))
// It is second, against itself.
console.log(playMatch([player], { seed: 'any text', seat: 1, opponent: player }))
```

- `createMover(network)` remembers the network's answer to each position, which makes matches about 18 times
  faster.
- `playMatch(players, match)` plays the same match with each player, and gives 1 for a win, 0.8 for a draw
  and 0 for a loss. The seed decides all the luck.
- A network as the opponent takes any free square a quarter of the time. Otherwise two networks would play
  the same game again and again.

## The exam

`takeExam(player)` follows every reply that an opponent could make, and gives the exact chance to lose to a
random and to a perfect opponent. It is for measuring, not for training. See [the exam](docs/exam.md).

`playEveryGame(first, second)` gives the exact chance of each result between two players.

## For neat-js

`createEnvironment()` gives the `Environment` that an `EvolutionSession` needs. On its own, it scores a
network by 400 games against somebody who takes any free square.

## License

MIT. See [LICENSE](../../LICENSE).
