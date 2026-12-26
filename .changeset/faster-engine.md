---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-environment': minor
---

A step of the engine takes a fifth less time, and a whole arena with four opponents runs almost three times as fast. Every
game is the same as before, to the last bit.

- The engine compares every ship and bullet with every rock. `SpatialIndex`, `buildSpatialIndex` and the other exports
  for it are gone, and so are `queryRocksNear` and its relatives on the game. Look through `game.state.rocks` instead.
- `detectCollisions(state)` takes only the state, and a `CollisionPair` has no `distance`.
- An agent needs no `spatialQueries` in its context, and `encodeGameState(state, playerId, reuse?, aimsOff?)` does not
  take them.
- A rule-based pilot takes a third of the time to decide what to do.
