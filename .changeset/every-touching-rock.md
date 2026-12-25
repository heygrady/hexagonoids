---
'@heygrady/hexagonoids-engine': minor
---

`detectCollisions` reports every rock that touches a ship, not only the first. When `verifyCollision` turns one down, the next one is looked at in the same tick, so a near miss can no longer hide a real crash. A ship still crashes once in a tick. `ManagedSpatialQueries` has a new `queryRocksIntersect`.
