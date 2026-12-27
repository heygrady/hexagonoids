---
'@heygrady/hexagonoids-environment': minor
---

Replace the fixed 1.2 s shot pause and 12° aim jitter in `PILOT_HANDS` with a fighter-plane burst-heat gun curve (`shotPause = 200 ms`, `heatPerShot = 0.34`, `coolPerSec = 0.35`, `overheatRelease = 0.40`) and `6°` aim jitter across both TypeScript and Rust (WASM + N-API).
