---
"@heygrady/hexagonoids-environment": minor
"@heygrady/hexagonoids-demo": minor
---

Pin `@neat-evolution/executor` to `^0.6.0` via root Yarn `resolutions` so all `@neat-evolution/*` packages emit `packedPhenotype` v1 and actually run on Rust WASM / N-API instead of silently falling back to JS; fail loudly when an accelerated runner is active and an executor lacks `packedPhenotype` v1 or when browser WASM fails to load; adopt `CPPN` as the default pilot algorithm.
