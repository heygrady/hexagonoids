---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-telemetry': minor
---

Games can be on other worlds: Ultima, Pale, Brim, Cinder, Amber, Rust, Haze, Deep, Halo and Magnus. Each has its own size and its
own light. The ship handles the same on all of them. A small world has a near horizon and few rocks, and a giant has many. For now
they are only behind an address such as `?world=pale`. Nothing changes on Home.

For code that uses the engine: `createGame` takes a `world`, `worldOf` gives one of the catalogue, and `state.world` says where a game is.
`accelerateShip` takes the `stretch` of the world. The movement functions have lost their `radius`, which none of them used. What a
network sees is in lengths, so it can fly on a world where it did not learn.
