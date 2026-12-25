---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-environment': minor
'@heygrady/tictactoe-environment': minor
'@heygrady/tictactoe-game': minor
'@heygrady/tournament-strategy': minor
---

Uses the neat-js packages released on 2026-12-25, which are ES modules only. Networks are a `StaticExecutor` with `forward`, and no longer a `SyncExecutor` with `execute`. The tournament strategies are an `EvaluationSchedule`, and `GlickoStrategy` can save its earlier champions and go on with them. `createEnvironment` of hexagonoids-environment moved from `/node` to the main entry. The library's random numbers changed, so a seed gives other games than before.
