---
'@heygrady/hexagonoids-engine': minor
---

`startOverseer` starts a world in which 10, 20 or 30 pilots live all over the globe, and one overseer flies through.
No pilot sees that ship and nothing hits it, and its shots hit rocks and ships. Pilots come back anywhere with room,
and their guns work everywhere. The globe always holds the same amount of rock, so it is never dry and never a swarm.

`copyGame` copies a game as it is now, and `startFromCopy` goes on from there. A copy is plain data and can go to a
worker.

`reseed` now makes the game an ordinary one again. Before, observe mode after a game in the arena still got the
arena's rocks.
