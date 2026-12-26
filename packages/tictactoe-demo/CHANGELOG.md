# @heygrady/tictactoe-demo

## 0.3.0

### Minor Changes

- aa3b537: Training uses the new defaults of neat-js, which were tested, where it had copies of the old ones. What is still set here is the output activation. In tic-tac-toe, the three HyperNEAT methods can now give a link a negative weight, and `allActivations` is gone. Networks of the older version read their inputs differently, so saved genomes are refused with an error, and saved opponents are ignored. Train new ones.
- 28ebbe1: Both games use evolution-session 0.5. Networks that an earlier version saved are refused, because they no longer mean the same. In tic-tac-toe a saved opponent starts again. Training takes less time, above all with DES-HyperNEAT and ES-HyperNEAT.
- e3acbaf: Training runs on `EvolutionSession` of the released neat-js. `createTraining` gives a session with the settings that suit the game, and it can stop, be saved and go on. The evolution managers, the algorithm registries, the module paths and the serialization code are gone. Two runs with the same seed now give the same agents. The first generation is number 1. Saved files name their method, so `replay` and the lab no longer take one, and files of earlier versions cannot be read.
- d819d41: Node.js 24 or newer is required.
- 3f30050: `Training` takes the place of `createTraining`. It trains several populations, each in its own worker, and picks the champion by new matches between their best networks. Networks start with every input linked to every output. A worker file is one call of `serveTraining`. HyperNEAT and its variants can now give a link a weight below 0.

### Patch Changes

- Updated dependencies [aa3b537]
- Updated dependencies [28ebbe1]
- Updated dependencies [e3acbaf]
- Updated dependencies [d819d41]
- Updated dependencies [d819d41]
- Updated dependencies [3f30050]
- Updated dependencies [242ec5e]
- Updated dependencies [3f30050]
  - @heygrady/tictactoe-environment@0.2.0
  - @heygrady/tictactoe-game@0.2.0
  - @heygrady/tournament-strategy@0.2.0

## 0.2.1

### Patch Changes

- 6defccb: Upgrade all @neat-evolution packages to latest versions (0.3.5 core, 0.6.2
  algorithms, 0.5.2+ environment/evaluator)
- Updated dependencies [6defccb]
  - @heygrady/tictactoe-environment@0.1.2
  - @heygrady/tournament-strategy@0.1.2

## 0.2.0

### Minor Changes

- 1312d28: Adjust training configuration: increase minimax opponent weight to 0.6, decrease sleeper weight to 0.4, and increase seed tournaments to 25

### Patch Changes

- 1312d28: Remove unused @neat-evolution dependencies identified by depcheck
- Updated dependencies [1312d28]
- Updated dependencies [1312d28]
- Updated dependencies [1312d28]
  - @heygrady/tictactoe-environment@0.1.1
  - @heygrady/tictactoe-game@0.1.1
  - @heygrady/tournament-strategy@0.1.1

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
  - @heygrady/tictactoe-environment@0.1.0
  - @heygrady/tournament-strategy@0.1.0
