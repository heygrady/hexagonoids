---
title: Draw the game with Babylon Lite
status: closed
track: game
created: 2026-12-25
updated: 2026-12-25
---

Phase 6 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

The one large step. The canvas component makes the new renderer and runs the new frame. All that drew the
game with Babylon.js is deleted in the same change. There is no switch between the two.

How it works now is in [the app's docs](../../../apps/hexagonoids/docs/structure.md#from-the-engine-to-the-screen).
What was compared and measured is in the project.

**Decided on the way:**

- The renderer stops during a pause and out of view. Before, a pause drew the same picture again and again.
- The debug setting of the camera is gone. It drew the box that decides what is on screen, and nobody used it.
- In a window lower than the canvas, the game now stops when it is scrolled away. Before, it went on, with sound,
  because the canvas could never be 60% in view there.
- The message without WebGPU is a start. The owner can change it, in `canvas/GameCanvas.tsx`.
- The experiment is deleted as a whole. All of it was a copy of the game, or needed the old one.
- The canvas is 16 by 9 at every size of the window. So the old box, which was never fitted again, was never wrong. The new
  one is fitted anyway.

**For the owner:** play Play and the arena, pause, scroll the front page, and change the size of the window.

## Done when

- [x] `apps/hexagonoids` does not import `@babylonjs/core` or `@heygrady/h3-babylon`.
- [x] `compare.mjs` on the old and the new build, with the same keys, shows only the differences that the
      project lists. Pictures go to the owner.
- [x] The same for an arena with 10 opponents (`GAME=arena`) and observe mode (`GAME=observe`). It compares two builds of
      the whole site, too.
- [x] Normal play, the arena, pause, menus, high scores, sound, observe mode and spawn debug work in the built site.
- [x] A browser without WebGPU shows the message and logs no error.
- [x] `measure.mjs` gives at most 0.6 ms of processor time for each frame on the computer of the project's
      table, and makes no graphics buffers in play.
- [x] The linter for Solid passes, and no test reports a Solid diagnostic.
- [x] The owner has played it.

## Log

- 2026-12-25: filed.
- 2026-12-25: added the arena's ships.
- 2026-12-25: phase 5 is done. Added how to use the frame, and what else goes.
- 2026-12-25: built. The site draws with Babylon Lite. The owner has to play it.
- 2026-12-25: rocks and lit cells no longer vanish in the corners while a part of them is in view.
- 2026-12-25: done. The owner has played it, and it is live.
