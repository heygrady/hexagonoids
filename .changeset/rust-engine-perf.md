---
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-demo': minor
---

Accelerate the Rust simulation engine (WASM and N-API) and wire Rayon multi-world batching (`flyTogetherBatchNative`):

- Switch release profile LTO from `thin` to `fat`.
- Split rock coordinates into contiguous SoA `rock_x`/`rock_y`/`rock_z` arrays with a lazy 32-band Y-latitude spatial index (`RockBandIndex`) using exact `|Δy| <= sqrt(2 * (1 - cos(θ)))` bounds and live-coordinate drift tracking (plus a fast linear path for `< 24` rocks in close-call snapshots).
- Eliminate per-tick allocations with reusable `StepScratch`, `DodgingScratch`, `LookBack` snapshot recycling, and hoisted `to_land`; remove duplicate `LookBack::before_crash` clone on ship-rock collisions.
- Optimize `encoding.rs` (branchless 8-octant `direction_of` with exact tie fallback, hoisted `speed2`/`rs`, exact algebraic early-out in `aim_at_opt`, upper-bound skip of the second `atan2`, and `encode_game_state_for_ship`), `pilot.rs` (precomputed 12-direction escape sin/cos table, `(x*x+y*y).sqrt()` instead of `hypot`, coast-crash early skip), and `vm.rs` (cached raw pointers in `execute_compiled`).
- Skip `supply_globe` when `rock_growth === 0` and rock counts haven't changed.
- Expose optional `flyTogetherBatch` on `AcceleratedArenaRunner`, wire `addon.flyTogetherBatchNative` in Node, add `scoreTogetherBatch` in `@heygrady/hexagonoids-environment`, and support optional `evaluateBatch` in `createWorldSchedule`.
