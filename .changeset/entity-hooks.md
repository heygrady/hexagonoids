---
'@heygrady/hexagonoids-engine': minor
---

Removed `useShip`, `useRock`, `useBullet`, `usePlayer`, `usePlayerScore` and `usePlayerLives`, which never updated after their first read. Read the entity from `engine.state` in a frame callback.
