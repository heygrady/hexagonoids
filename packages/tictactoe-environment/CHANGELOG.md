# @heygrady/tictactoe-environment

## 0.2.0

### Minor Changes

- e3acbaf: Uses the neat-js packages released on 2026-12-25, which are ES modules only. Networks are a `StaticExecutor` with `forward`, and no longer a `SyncExecutor` with `execute`. The tournament is an `EvaluationSchedule`, and can save its state and go on with it. `createEnvironment` of hexagonoids-environment moved from `/node` to the main entry. The library's random numbers changed, so a seed gives other games than before.
- d819d41: Node.js 24 or newer is required.
- 242ec5e: Added `takeExam`, which says exactly how good a tic-tac-toe player is: its chance to lose to a random and to a perfect opponent, over every reply that the opponent could make. `playEveryGame` gives the exact chance of each result between any two players.
- 3f30050: Added `createMover` and `playMatch`, which play a match that its seed repeats exactly. `takeExam` also gives `scoreAgainstRandom`. The scoring by weights, confidence and built-in players is gone, with `TicTacToeEnvironment` and its configuration. `createEnvironment` takes no options any more.

### Patch Changes

- e4ad5ab: Upgrade `@neat-evolution/*` to the rebalanced multi-species defaults (`speciesTarget: 6`, `populationSize: 120`, `dropoffAge: 30`, anti-bloat link/node removal) and workload presets.
- aa3b537: Training uses the new defaults of neat-js, which were tested, where it had copies of the old ones. What is still set here is the output activation. In tic-tac-toe, the three HyperNEAT methods can now give a link a negative weight, and `allActivations` is gone. Networks of the older version read their inputs differently, so saved genomes are refused with an error, and saved opponents are ignored. Train new ones.
- 28ebbe1: Both games use evolution-session 0.5. Networks that an earlier version saved are refused, because they no longer mean the same. In tic-tac-toe a saved opponent starts again. Training takes less time, above all with DES-HyperNEAT and ES-HyperNEAT.
- Updated dependencies [e4ad5ab]
- Updated dependencies [aa3b537]
- Updated dependencies [28ebbe1]
- Updated dependencies [e3acbaf]
- Updated dependencies [d819d41]
- Updated dependencies [d819d41]
  - @heygrady/tictactoe-game@0.2.0

## 0.1.2

### Patch Changes

- 6defccb: Upgrade all @neat-evolution packages to latest versions (0.3.5 core, 0.6.2
  algorithms, 0.5.2+ environment/evaluator)

## 0.1.1

### Patch Changes

- 1312d28: Remove unused dependencies (worker-threads, proper-lockfile)
- Updated dependencies [1312d28]
  - @heygrady/tictactoe-game@0.1.1

## 0.1.0

### Minor Changes

- 6bb78fc: Add tic-tac-toe game packages with NEAT AI training support
  - tictactoe-game: Pure game logic with multiple AI player types (minimax, heuristic, random, NEAT)
  - tictactoe-environment: NEAT environment adapter for evolving neural network players
  - tictactoe-demo: CLI training pipeline with evolution manager
  - tournament-strategy: Glicko-2 rating system and Swiss tournament pairing strategies

### Patch Changes

- Updated dependencies [6bb78fc]
  - @heygrady/tictactoe-game@0.1.0
