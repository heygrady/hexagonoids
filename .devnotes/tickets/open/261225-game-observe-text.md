---
title: Draw observe mode's words on the page
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

Phase 4b of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

`ObserveOverlay.tsx` makes 3D letters for "Training Generation 3 for 12s" and three more lines. The menus
already draw words on the page in the same letters, with `VectorText` and `hud/textPath.ts`. Use that. Then
the renderer only has to draw digits.

**After:** `feat/menus`, which has `VectorText`, and `chore/solid-2-checks`, which changes observe mode.
**Files:** `modes/ObserveOverlay.tsx`, a style sheet, a test.

**Solid:** an ordinary component. The signals are there already and change about once a second, so they may
drive the page. Pick the line with `Show` or `Switch`. No effect is needed.

## Done when

- [ ] The same four lines show at the same moments, in the same place and size at 1280 by 720, and within
      a few pixels in a narrow window.
- [ ] `ObserveOverlay.tsx` does not import Babylon.js.
- [ ] A test checks which line shows for each state.
- [ ] A screen reader can read the lines.

## Log

- 2026-12-25: filed.
