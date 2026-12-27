---
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-telemetry': minor
---

A new game: the campaign. It goes through ten worlds, the weakest pilots first, with more rocks and more pilots on each. A round is won with
more points than all pilots of the world together, and two of three rounds open the next world. The camera flies there over the map. The
browser remembers how far you are.

For code that uses the engine: `startWithCountdown` lets the first round begin with 3, 2, 1, and `startNextGame` plays three more rounds in the
same world.
