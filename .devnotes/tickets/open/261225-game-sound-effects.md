---
title: Sound effects for the game
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

The game is silent. The owner wants sounds for four things: flying, shooting, rocks breaking up, and the
ship being destroyed. The work is in progress on the `feat/sound-effects` branch.

What the engine tells the app today:

- **A rock is hit, or the ship crashes:** the `onCollision` hook. The app already uses it for sparks and
  explosions, in `HexagonoidsCanvas.tsx`.
- **Shooting and flying:** there is no hook. The app can see a new bullet in `engine.bulletIds()`, and
  thrust in the player's `thrustPressedAt`, which `EntityVisualSync.tsx` reads to draw the flame.
- `onEntitySpawned`, `onEntityDestroyed` and `onWaveSpawned` are declared in the engine's `hooks.ts`, but
  nothing calls them. Call them or remove them as part of this work.

Browsers block sound until the player presses a key or clicks. Observe mode can start without that.

Music would use the same audio code later: [261225-game-music](../parked/261225-game-music.md).

## Done when

- [ ] Flying, shooting, a rock breaking up and the ship being destroyed each have a sound.
- [ ] A player can turn the sound off.
- [ ] The three hooks that never fire are either used or gone, and the engine's
      [test notes](../../../packages/hexagonoids-engine/docs/testing.md) say so.

## Log

- 2026-12-25: filed. Work is under way on `feat/sound-effects`.
