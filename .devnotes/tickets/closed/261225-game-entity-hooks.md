---
title: The engine's entity and player hooks never update
status: closed
track: game
created: 2026-12-25
updated: 2026-12-25
---

`useShip`, `useRock`, `useBullet`, `usePlayer`, `usePlayerScore` and `usePlayerLives` in
`@heygrady/hexagonoids-engine/solid` keep the value they first read. After a player's lives go from 3 to
1, `usePlayerLives` still says 3.

The state keeps entities in a `Map`, and a Solid store does not track what is inside one. The game also
changes each entity in place, so even a tracked read would return the same object. Nothing in the app
uses these hooks: it reads the state once per frame. `useGameTime`, `useWave`, `useGameOver` and the id
lists do update.

## Done when

- [x] The hooks are removed, or they update and have a test that says so.

## Log

- 2026-12-25: Found while checking the code against Solid 2's guides. Removing them looks best, because
  nothing uses them.
- 2026-12-25: Done. Removed all six, and the README says to read entities once per frame.
