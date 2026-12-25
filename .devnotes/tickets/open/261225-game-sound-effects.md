---
title: Sound effects for the game
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

The owner wants sounds for four things: flying, shooting, rocks breaking up, and the ship being destroyed.
All four are in the game, and the owner has approved how they sound. How it works:
[Sound](../../../apps/hexagonoids/docs/structure.md#sound).

Left to do:

- **Release the audio packages.** The game uses `@heygrady/solid-tone` 2, which is not released yet. Until
  then the branch installs it from a local file that is not in the repo. After the release, drop that commit,
  add `@heygrady/*` to `npmPreapprovedPackages` in `.yarnrc.yml` and run `yarn`.
- **Three engine hooks.** `onEntitySpawned`, `onEntityDestroyed` and `onWaveSpawned` are declared in the
  engine's `hooks.ts`, but nothing calls them, and the sounds did not need them. Remove them.

Music would use the same audio code later: [261225-game-music](../parked/261225-game-music.md).

## Done when

- [x] Flying, shooting, a rock breaking up and the ship being destroyed each have a sound.
- [x] A player can turn the sound off.
- [x] The game goes on when audio cannot be used.
- [ ] The audio packages come from the registry.
- [ ] The three hooks that never fire are either used or gone, and the engine's
      [test notes](../../../packages/hexagonoids-engine/docs/testing.md) say so.

## Log

- 2026-12-25: filed. Work is under way on `feat/sound-effects`.
- 2026-12-25: the owner chose the first of the sound sets, by ear. Their values must stay as they are. New
  wishes go in [261225-game-better-sounds](261225-game-better-sounds.md).
- 2026-12-25: moved to Solid 2, together with the menus. The sounds are the same: the tests that measure them
  did not change. Audio was broken on purpose in five ways, and the game went on each time.
