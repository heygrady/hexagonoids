---
title: Give the engine its own maths, without Babylon.js
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

Phase 2 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

`hexagonoids-engine` and `hexagonoids-environment` use Babylon's `Vector3` and `Quaternion`. They take a 3D
engine into Node and into every training worker for a few functions. The experiment has a copy of just
those functions, in `apps/hexagonoids/src/experiments/babylon-lite/maths.ts`. It gives the same games to
the last bit, and the engine goes from 28 kB to 12 kB (gzip).

- Move it to `packages/hexagonoids-engine/src/features/engine/maths/`, with tests, and export it. The app
  and the environment use it from there.
- Keep the order of every operation. `(a * b) * c` and `a * (b * c)` differ in the last bit.
- Keep the fields as `declare x: number`. Without `declare`, a tick takes 22% longer.
- The app still draws with Babylon.js. Where it hands an engine quaternion to a node, it copies the four
  numbers. Most places do that already.
- Leave the spatial index alone. See "Performance" in the project.

**After:** `fix/physics-bugs` and `fix/agent-directions`, because they change the same files. **Files:** the
ten engine files and one environment file that import `math.vector`, their tests, both `package.json`
files. **Solid:** `features/solid` does not import Babylon and does not change.

## Done when

- [ ] `grep -r babylonjs packages/hexagonoids-engine packages/hexagonoids-environment` finds nothing in
      the source, the tests or `package.json`.
- [ ] Before Babylon.js leaves the package, `check-maths.mjs 40` in the project folder says that every
      game is identical, on the code that is then on `main`.
- [ ] The engine's own tests pass with no change to a number in them.
- [ ] A tick is no slower than before, in the same script.
- [ ] There is a changeset for both packages.

## Log

- 2026-12-25: filed.
