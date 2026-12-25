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

## Done when

- [ ] Each file is deleted, or something uses it.
- [ ] `yarn check`, `yarn test` and `yarn build` pass.

## Log

- 2026-12-25: filed.
