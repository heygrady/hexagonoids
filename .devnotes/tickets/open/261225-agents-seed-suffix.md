---
title: Text added to a random seed does nothing
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

`createRNG` of neat-js reads a seed that came from `toSeed()`, like `__rng:123`, up to the end of the number. So
`__rng:123:game:0` and `__rng:123:game:1` give the same random numbers, without an error. Typed seeds, like
`phase03:game:0`, work.

It made four tic-tac-toe populations on the page the same population, and no measurement with typed seeds showed
it. That is fixed. In hexagonoids these add text to a seed that they are given: `HexagonoidsEnvironment`,
`runCurriculum`, `curriculumSnapshot`, `simulateScenario`, and `generationSeedPack` in the training. Today they only
get typed seeds.

## Done when

- [ ] In neat-js, `createRNG` reads `__rng:` only when nothing but a number follows it, and mixes everything else like
      any other text. `scoreIndependentBatch` in its evaluator adds text to a seed as well.
- [ ] A test here passes a seed from `toSeed()` to `HexagonoidsEnvironment` and gets different games.

## Log

- 2026-12-25: filed.
