---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-telemetry': minor
---

Games can be on other worlds: Pluto, the Moon, Io, Mercury, Titan, Mars, Venus, Neptune, Saturn and Jupiter. Each has its own size and its
own light. The ship handles the same on all of them. A small world has a near horizon and few rocks, and a giant has many. For now
they are only behind an address such as `?world=moon`. Nothing changes on Earth.

For code that uses the engine: `createGame` takes a `world`, `worldOf` gives one of the catalogue, and `state.world` says where a game is.
`accelerateShip` takes the `stretch` of the world. The movement functions have lost their `radius`, which none of them used. What a
network sees is in lengths, so it can fly on a world where it did not learn.
