---
'@heygrady/hexagonoids-environment': minor
---

Include incoming enemy bullets in the `danger` observation inputs (`18–25`) across both TypeScript and Rust encoders, using the same projection and 3-second time-to-impact formula as rocks and ships (within rock sight range, excluding the ship's own bullets).
