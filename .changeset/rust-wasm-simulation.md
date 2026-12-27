---
"@heygrady/hexagonoids-environment": minor
"@heygrady/hexagonoids-demo": patch
---

Add Rust WebAssembly (`+simd128`) and native Node N-API (`rayon`) simulation backend for `flyTogether` / `scoreTogether` using `@neat-evolution/executor@0.6.0` `PackedPhenotype` v1, with auto-generated Rust constants from `constants.ts` and transparent TypeScript fallback when Rust artifacts are absent.
