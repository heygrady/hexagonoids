---
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-demo': minor
---

Adopt Variant B training goals and high-density arena defaults:

- Clean point weights: `hunter` (`rock: 1, ship: 2`), `miner` (`rock: 1, ship: 0.5`), `generalist` (`rock: 1, ship: 1`), with `closeCalls: true` and `aimMoments: false` for all three goals.
- Remove the 40 s `maxTicks = 1200` cap for `miner` in `createTraining` and `polishChampion`.
- Thread optional `globeRocks` through `flyTogether`, `scoreTogether`, `scoreTogetherBatch`, `HexagonoidsEnvironment`, `createTraining`, and the Rust core/N-API/WASM bindings.
- Raise the default training arena density on Home to High (`80` rocks, `14` seats), scaled by planet size via `seatsOn` and `rockSurface`.
