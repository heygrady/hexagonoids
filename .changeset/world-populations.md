---
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-demo': patch
'@heygrady/hexagonoids-telemetry': minor
---

Each world has pilots of its own. In the arena on Home, every opponent comes from another world, and the result of a round says which. When
it loses a ship, the pilots of its world learn, by the size and the rocks of that world. On any other world you meet the pilots who live there.
They begin as copies of the pilots that your browser has already, and those are kept.

For code that uses the packages: `createTraining` takes a `world`, `seatsOn` says how many ships learn together there, `from` of
a player is the world that its pilot is from, and `turnDone` records the points of a turn.
