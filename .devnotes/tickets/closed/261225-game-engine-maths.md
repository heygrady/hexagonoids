---
title: Give the engine its own maths, without Babylon.js
status: closed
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

- [x] `grep -r babylonjs packages/hexagonoids-engine packages/hexagonoids-environment` finds nothing in
      the source, the tests or `package.json`.
- [x] Before Babylon.js leaves the package, `check-maths.mjs 40` in the project folder says that every
      game is identical, on the code that is then on `main`.
- [x] The engine's own tests pass with no change to a number in them.
- [x] A tick is no slower than before, in the same script.
- [x] There is a changeset for both packages.

## Log

- 2026-12-25: filed.
- 2026-12-25: the script can now compare two builds of the packages, so it works without Babylon.js in one of them.
  It also plays the arena and does what training does. Against the code on `main`, 40 runs of each are
  identical to the last bit:

  | What                                                                       | Steps   | Numbers     | Games to the end |
  | -------------------------------------------------------------------------- | ------- | ----------- | ---------------- |
  | Play, with random keys                                                     | 452,642 | 62,510,829  | 183              |
  | Arena, with 10 opponents and their pilots                                  | 397,099 | 303,184,971 | 292              |
  | Training: exercises, saved scenes and a whole game, with all an agent sees | 640,203 | 57,618,310  | 40               |

  A build with one sum in another order is caught within the first steps.
- 2026-12-25: each function gives the same result as its twin in Babylon.js for a million random inputs, with zeros,
  infinities and very small numbers among them. The game's Solid store around the engine gives the same too.
- 2026-12-25: a step of Play is 8% faster, and one of the arena takes as long as before (the middle of 15 pairs of
  runs, twice). On a busy computer that is 12 µs and 105 µs.
- 2026-12-25: the type checker finds every place where the two kinds of vector meet. The app had one, which gave the
  engine a vector of Babylon.js. A few of its tests needed `test/helpers/toBabylon.ts`. Three tests of the engine
  used functions that the new module does not have. They now use others, with the same numbers. Done.
