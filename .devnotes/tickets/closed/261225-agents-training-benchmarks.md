---
title: Three training benchmarks fail
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

All three benchmarks that run real training stop with `Cannot find module`: two in
`packages/hexagonoids-demo/test/training.performance.bench.ts` and one in `training.flamegraph.bench.ts`.

**Cause.** `src/train.ts` finds the environment's worker file by going up two folders from its own place.
That is right for the built file in `dist/esm/`. The benchmarks import the source, which is one folder
higher, so the path ends up outside `packages/`. These files count folders in the same way:
`src/persistence/saveGenome.ts`, `src/persistence/appendGenerationLog.ts` and `src/features/lab/runLab.ts`.
Run from source, they would write to the wrong place.

`src/features/scenarios/options.ts` already has a way that works from both: it goes up until it finds
`package.json`.

To see it: `yarn workspace @heygrady/hexagonoids-demo bench test/training`.

## Done when

- [x] The three benchmarks finish.
- [x] All four files find the package folder in one shared way, which works from `src` and from `dist`.

## Log

- 2026-12-25: filed. The benchmarks were run today, and all three failed.
- 2026-12-25: done. `src/packageRoot.ts` finds the package folder, for all five files that need it. The
  benchmarks now run the built package, because its workers are built files. All three finish.
