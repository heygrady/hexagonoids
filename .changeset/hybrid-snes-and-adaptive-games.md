---
'@heygrady/hexagonoids-demo': minor
---

Add async parallel world evaluation helpers (`polishChampionAsync`, `polishStepAsync`, `buildPolishWorlds`) with `OptimizerState` re-export, add adaptive `games` ramping in `createWorldSchedule`/`createTraining` for mature populations (`40 -> 80` games across gens `100 -> 140` while respecting explicit `games` overrides), and wire hybrid `CPPN` -> `SNES` polishing with persisted `optimizerState` into browser training once populations reach generation 60.
