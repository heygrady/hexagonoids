---
"@heygrady/hexagonoids-environment": minor
"@heygrady/hexagonoids-demo": minor
---

Enable Rust WASM (`+simd128`) acceleration in browser training workers (`train.worker.ts` and `population.worker.ts`) and raise default training robustness from 8 to 40 flights per generation across 4 worlds (10 flights/world) with 8 close calls per world (32 per generation), cutting fitness noise while staying under 1 s/generation in parallel.
