---
title: Take the game out of the Solid store
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

Phase 7 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

`createReactiveEngine` keeps the whole game in a Solid store, and every tick is a write to it. After phase 6
nothing follows single ships or rocks any more: the frame, the menus, the sounds and observe mode read
`engine.state` when they need it. So the store has no readers.

It is used in `EngineProvider`. `FrameProvider`, `GameScreenProvider`, `useGameLoop`, `useTitleRocks`, the sounds, observe
mode and spawn debug take it from `useGameState`, and only read `engine.state` or call `tick` and `mutate`.

Use the plain `createGame` in the app. If a part of the page has to follow something, such as the end of a
game, give it one signal that is set when it happens. Then delete `features/solid` from the engine, if nothing
else uses it.

This makes the code smaller. It does not make the game faster in a way that anyone can see: a tick goes from
7.8 to 2.4 µs, and a frame lasts 16,700.

**After:** phase 6. **Files:** `apps/hexagonoids/src/components/hexagonoids/engine`, places that call
`useGameState`, `packages/hexagonoids-engine/src/features/solid` and its tests.

**Solid:** the engine is a plain object from a context, not a store. Its events set the few signals, outside
any compute part.

## Done when

- [ ] The app does not import `@heygrady/hexagonoids-engine/solid`, and the package has no such export.
- [ ] `solid-js` is not a dependency of `hexagonoids-engine`.
- [ ] The tests for menus, sound and observe mode pass.
- [ ] There is a changeset for the engine.

## Log

- 2026-12-25: filed.
- 2026-12-25: phase 6 is built. Added who uses the store now.
