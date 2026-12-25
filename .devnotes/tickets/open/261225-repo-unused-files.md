---
title: App files that nothing imports
status: open
track: repo
created: 2026-12-25
updated: 2026-12-25
---

No file in the app or its tests imports these. Paths are in `apps/hexagonoids/src/`.

- `components/hexagonoids/GlobeCamera.tsx`
- `components/hexagonoids/common/cellMaterialPool.ts`
- `components/hexagonoids/rock/getBorderVertex.ts`
- `components/hexagonoids/rock/targetIsInsidePoints.ts`
- `components/hexagonoids/utils/geometry.ts`
- `components/hexagonoids/utils/performanceMonitor.ts`
- `components/solid-babylon/hooks/onAfterRender.ts`
- `components/tictactoe/stores/player/PlayerSetters.ts`
- `utils/Pool.ts`

`components/hexagonoids/pool/MasterMeshManager.ts` is exported from its folder, but nothing uses it.

It is also phase 4a of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md): what is deleted
does not have to be moved. For that, look at three more files that only tests use, all in
`components/hexagonoids/ship/`: `velocity.ts`, `getNextPosition.ts` and `getNextPoint.ts`. Do this after
`feat/menus` lands, and check the list again then.

## Done when

- [ ] Each file is deleted, or something uses it.
- [ ] `yarn check`, `yarn test` and `yarn build` pass.

## Log

- 2026-12-25: filed.
- 2026-12-25: made a phase of the Babylon Lite project, with three more files to look at.
