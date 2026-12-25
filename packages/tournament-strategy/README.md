# @heygrady/tournament-strategy

Tournament and rating system implementations for evaluating NEAT genomes through competitive play. This package provides two evaluation strategies: a Swiss-style tournament system with Buchholz tiebreakers, and a Glicko-2 rating system that tracks skill uncertainty over generations.

Both are an `EvaluationSchedule` of `@neat-evolution/evaluation-schedule`: they decide which genomes play each other, and turn the results into a fitness. Give one to an `EvolutionSession` as its `schedule`.

## Purpose

- **Swiss Tournaments**: Pair genomes by performance bracket to ensure competitive matches
- **Glicko-2 Ratings**: Track skill and uncertainty with a proven chess rating system
- **Multi-Component Fitness**: Combine environment scores, tournament results, and rating data
- **Generational Heroes**: Maintain a pool of historical best performers for benchmarking

## How it Fits into the Ecosystem

- **@neat-evolution/evolution-session**: Runs the evolution, and calls the strategy once in each generation
- **@heygrady/tictactoe-environment**: Plays the matches
- **@heygrady/tictactoe-demo**: Configures and runs training with these tournament strategies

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

## Key Components

### Strategy Classes

- **`SwissTournamentStrategy`**: Runs multiple rounds of Swiss-paired matches with Buchholz scoring for strength-of-schedule adjustments
- **`GlickoStrategy`**: Uses Glicko-2 rating system with optional seed tournaments against built-in AI opponents

### Types

- **`ScoreComponents`**: Components for Swiss fitness calculation (environmentScore, tournamentScore, seedScore, buchholzScore)
- **`GlickoScoreComponents`**: Components for Glicko fitness (environmentScore, seedScore, glickoScore, conservativeScore)
- **`SwissTournamentStrategyOptions`**: Configuration for Swiss tournaments
- **`GlickoStrategyOptions`**: Configuration for Glicko strategy including hero management
- **`HeroGenome`**: Tuple of genome entry and Glicko rating data for historical best performers

### Utilities

- **`defaultFitnessCalculator`**: Default weighted combination for Swiss tournament scores
- **`defaultGlickoStrategyOptions`**: Sensible defaults for Glicko-2 configuration
- **`toId(entry)`**: Convert genome entry to unique numeric ID for tracking

## Usage

### Swiss tournament

```ts
// swiss.ts
import { createEnvironment } from '@heygrady/tictactoe-environment'
import { SwissTournamentStrategy } from '@heygrady/tournament-strategy'
import { EvolutionSession } from '@neat-evolution/evolution-session'
import { NEATAlgorithm } from '@neat-evolution/neat'

const session = new EvolutionSession({
  algorithm: NEATAlgorithm,
  environment: createEnvironment({}),
  schedule: new SwissTournamentStrategy({
    matchPlayerSize: 2,
    rounds: 5,
    minScore: -0.25, // the lowest and the highest score of the environment
    maxScore: 3,
    individualSeeding: true, // also play the built-in players first
  }),
  onGeneration: ({ number, champion }) => console.log(number, champion.fitness),
})
await session.evolve({ generations: 3 })
```

### Glicko-2 ratings with heroes

```ts
// glicko.ts
import { createEnvironment } from '@heygrady/tictactoe-environment'
import { GlickoStrategy } from '@heygrady/tournament-strategy'
import { EvolutionSession } from '@neat-evolution/evolution-session'
import { NEATAlgorithm } from '@neat-evolution/neat'

const schedule = new GlickoStrategy({
  matchPlayerSize: 2,
  rounds: 5,
  individualSeeding: true, // rate everyone against the built-in players first
  numSeedTournaments: 5,
  heroPoolRatio: 0.2, // for 100 genomes, 20 earlier champions play too
  // The weights must sum to 1.
  fitnessWeights: {
    seedWeight: 0.2, // the games against the built-in players
    envWeight: 0.3, // the scores of the matches
    glickoWeight: 0.25, // the rating
    conservativeWeight: 0.25, // the rating minus twice its uncertainty
  },
  onBestExecutorUpdate: ({ fitness, rating }) => console.log(fitness, rating),
})

const session = new EvolutionSession({
  algorithm: NEATAlgorithm,
  environment: createEnvironment({}),
  schedule,
})
await session.evolve({ generations: 3 })
```

After each generation, its best genome becomes a hero. Later generations play a sample of the heroes, so
a genome cannot win only by beating its own generation. The heroes are part of `session.checkpoint`.

### Custom Fitness Calculator

```ts
// calculator.ts
import {
  type FitnessCalculator,
  SwissTournamentStrategy,
} from '@heygrady/tournament-strategy'
import type { AnyGenome } from '@neat-evolution/core'

// 1. Define custom fitness calculation logic
const customFitnessCalculator: FitnessCalculator<AnyGenome> = ({
  environmentScore,
  tournamentScore,
  buchholzScore,
  seedScore,
}) => {

  // 2. Weight components according to your priorities
  // Example: Heavily favor tournament wins over raw environment scores
  let fitness = tournamentScore * 0.5 + (buchholzScore ?? 0) * 0.3

  // 3. Add seed score if available (from individual seeding)
  if (seedScore != null) {
    fitness += seedScore * 0.1
  }

  // 4. Environment score as minor factor
  fitness += environmentScore * 0.1

  return fitness
}

// 5. Use with SwissTournamentStrategy
const strategy = new SwissTournamentStrategy({
  individualSeeding: true,
  fitnessCalculator: customFitnessCalculator,
})
```

## How Tournament Scoring Works

### Swiss Tournament Flow

1. **Round 1**: Random pairing of all genomes
2. **Subsequent Rounds**: Pair by score bracket (winners play winners)
3. **Buchholz Calculation**: Sum opponents' scores for strength-of-schedule
4. **Final Fitness**: Weighted combination of environment, tournament, and Buchholz scores

### Glicko-2 Flow

1. **Seed Tournaments** (optional): Each genome plays against AI opponents (minimax, heuristic, random)
2. **Rating Initialization**: Genomes start at seeded rating based on AI performance
3. **Head-to-Head Matches**: Swiss-paired matches update Glicko ratings
4. **Hero Selection**: Generation's best performer added to hero pool
5. **Final Fitness**: Weighted combination of seed, environment, Glicko, and conservative ratings

## License

MIT License - see [LICENSE](../../LICENSE) for details.
