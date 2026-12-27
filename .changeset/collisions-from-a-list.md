---
'@heygrady/hexagonoids-engine': patch
'@heygrady/hexagonoids-demo': patch
'@heygrady/tictactoe-demo': patch
---

A generation of the arena's pilots takes about 15% less work, with the same results to the last bit. The collisions read the
places of all rocks from one list of numbers, and a rule-based pilot no longer sorts all rocks to find the nearest.

The training commands in Node take about 40% less memory: each worker has a limit for the room that V8 keeps for new objects.
