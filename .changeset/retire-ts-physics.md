---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-environment': minor
---

Retire duplicate TypeScript physics and simulation code so the Rust/WASM engine (`hexagonoids-core` / `hexagonoids-wasm`) is the single source of truth.

- Add `game_clone`, direct entity placement helpers (`game_spawn_rock_at`, `game_spawn_ship_at`, `game_spawn_bullet_at`), and state helpers (`game_clear_rocks`, `game_clear_entities`, `game_ensure_player`, `game_remove_player`, `game_set_player_score`, `game_set_player_lives`, `game_set_player_burst_fuel`, `game_clear_player_regen`, `game_set_ship_velocity`, `game_kill_player`, `game_filter_rocks_near`, `game_set_mode`) to `WasmGameHandle`.
- Add `WasmSimulation` wrapper in `@heygrady/hexagonoids-environment` and migrate `dodging`, `timeTrialExam`, `pilotRating`, `simulateGame`, and `flyTogether` onto it.
- Remove duplicate TS simulation/physics files and obsolete unit tests from `@heygrady/hexagonoids-engine`, keeping pure math, world metadata, constants, types, read-only helpers, and `createRulePilot`.
- Replace `wasmParity.test.ts` and `wasmGameParity.test.ts` with `wasmGame.test.ts` verifying `WasmGameHandle` behavior directly.
