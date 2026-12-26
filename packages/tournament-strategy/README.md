# @heygrady/tournament-strategy

Scores a population of neural networks by matches. It works for every game that can be played again
exactly from a seed, and where you can say how well each player did. It needs no expert, no built-in
players and no weights to tune.

`ReplayTournament` is an `EvaluationSchedule` of `@neat-evolution/evaluation-schedule`. Give it to an
`EvolutionSession` as its `schedule`.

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
yarn add @heygrady/tournament-strategy
```

### npm

Create a `.npmrc` file in your project root:

```
@heygrady:registry=https://npm.pkg.github.com
```

Then install:

```bash
npm install @heygrady/tournament-strategy
```

## How it works

In each generation:

1. **Everybody plays the same matches.** The opponents are champions of earlier generations, and players
   who act at random. So a better result means a better player, and not an easier match.
2. **Each match is worth the same, divided among those who did well in it.** A win that only two players
   have is worth much more than one that everybody has. This keeps a player that can do what nobody else
   can, until its skill has spread.
3. **The matches that most of the best players lost come back** in the next generation. They are up to half
   of all matches. One that nobody can win is not brought back.

The last two belong together. Matches that come back show the hole, and shared credit keeps the few that
can close it. Without shared credit, 13 of 48 tic-tac-toe trainings ended with a hole in the champion's
game. With it, 2 of 48 did.

## Usage

```ts
// train.ts
import { ReplayTournament } from '@heygrady/tournament-strategy'
import { EvolutionSession } from '@neat-evolution/evolution-session'
import { NEATAlgorithm } from '@neat-evolution/neat'

import { environment, playMatch } from './myGame.js'

const session = new EvolutionSession({
  algorithm: NEATAlgorithm,
  environment,
  schedule: new ReplayTournament({
    seats: 2,
    matches: 1600,
    play: (players, matches) =>
      matches.map((match) => players.map((player) => playMatch(player, match))),
  }),
})
await session.evolve({ generations: 100 })
const champion = session.checkpoint?.champion
```

| Option    | What it does                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------- |
| `play`    | plays every match with every player, and gives `results[match][player]`, from 0 (lost) to 1 (won)  |
| `seats`   | how many players a match has. It can be 1, for a game without opponents, or more than 2           |
| `matches` | how many matches each player plays in a generation. More is steadier, and takes longer            |

A `Match` has:

| Field       | What it is                                                                                    |
| ----------- | --------------------------------------------------------------------------------------------- |
| `seed`      | decides all the luck. **The same seed must always give the same match**                       |
| `seat`      | where the scored player sits, from 0                                                          |
| `opponents` | who sits in the other seats, in order. `undefined` is somebody who acts at random             |

`play` also gets the context of the schedule. With `context.evaluateIndependentBatch` it can play in
workers, for games that take longer.

When the opponents are networks that always answer the same, give them some luck too. In tic-tac-toe they
make a random move a quarter of the time. Otherwise every match between two networks is the same one.

## Which network to use

- **Do not use `session.checkpoint.best`, and do not set `patience`.** The fitness says how a network did
  among the others of its generation. The best number of all generations is usually an early one, when
  everybody else was still bad.
- Use `session.checkpoint.champion`, the best of the last generation.
- Better, train several populations and let their champions play the same new matches.
  `pickChampion(results)` gives the one that lost the fewest. One population may keep a hole. It is rare
  that all of them do.

[@heygrady/tictactoe-demo](../tictactoe-demo/README.md) does this. The measurements behind the choices are
in [the notes of the project](../../.devnotes/projects/02-tictactoe-training/README.md).

## License

MIT. See [LICENSE](../../LICENSE).
