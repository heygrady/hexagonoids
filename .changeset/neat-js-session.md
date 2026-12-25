---
'@heygrady/hexagonoids-demo': minor
'@heygrady/tictactoe-demo': minor
---

Training runs on `EvolutionSession` of the released neat-js. `createTraining` gives a session with the settings that suit the game, and it can stop, be saved and go on. The evolution managers, the algorithm registries, the module paths and the serialization code are gone. Two runs with the same seed now give the same agents. The first generation is number 1. Saved files name their method, so `replay` and the lab no longer take one, and files of earlier versions cannot be read.
