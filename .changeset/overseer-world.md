---
'@heygrady/hexagonoids-engine': minor
---

`startOverseer` starts the world of the arena with an overseer in place of a person. No pilot sees that ship and nothing hits
it, and its shots hit rocks and ships. It has room for 60 pilots, and they come back anywhere on the globe.

`copyGame` copies a game as it is now, and `startFromCopy` goes on from there. A copy is plain data and can go to a
worker.

`reseed` now makes the game an ordinary one again. Before, observe mode after a game in the arena still got the
arena's rocks.
