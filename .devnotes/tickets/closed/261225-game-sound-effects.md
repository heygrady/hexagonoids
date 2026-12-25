---
title: Sound effects for the game
status: closed
track: game
created: 2026-12-25
updated: 2026-12-25
---

The owner wants sounds for four things: flying, shooting, rocks breaking up, and the ship being destroyed.
All four are in the game, and the owner has approved how they sound. How it works:
[Sound](../../../apps/hexagonoids/docs/structure.md#sound).

Music would use the same audio code later: [261225-game-music](../parked/261225-game-music.md).

## Done when

- [x] Flying, shooting, a rock breaking up and the ship being destroyed each have a sound.
- [x] A player can turn the sound off.
- [x] The game goes on when audio cannot be used.
- [x] The audio packages come from the registry.
- [x] The three hooks that never fire are either used or gone, and the engine's
      [test notes](../../../packages/hexagonoids-engine/docs/testing.md) say so.

## Log

- 2026-12-25: filed. Work is under way on `feat/sound-effects`.
- 2026-12-25: the owner chose the first of the sound sets, by ear. Their values must stay as they are. New
  wishes go in [261225-game-better-sounds](../open/261225-game-better-sounds.md).
- 2026-12-25: moved to Solid 2, together with the menus. The sounds are the same: the tests that measure them
  did not change. Audio was broken on purpose in five ways, and the game went on each time.
- 2026-12-25: the audio packages are released, and the game installs them from the registry. They are the
  code that was tested before, apart from comments. The three hooks are gone. Closed.
