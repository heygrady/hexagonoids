---
title: A renderer on Babylon Lite, not used yet
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

Phase 3 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

The one file that knows about Babylon Lite. It makes the scene once: globe, cells, the shapes, the score's
digits, three lights and the camera. After that it takes lists of matrices and colours, and draws them.

Start from `renderer.ts`, `shapes.ts`, `globe.ts`, `outlines.ts` and `instances.ts` in the experiment. Put
them in `apps/hexagonoids/src/components/hexagonoids/render/`. `instances.ts` is what phase 5 builds on, so
settle it first. The site does not import any of this until phase 6.

What to add to the experiment:

- Do not draw a list that is empty.
- Turn on `enableDeviceLostSceneRecovery`, and report when it fails.
- Tell apart "this browser has no WebGPU" and any other fault.
- Take `martinez-polygon-clipping`, `earcut` and `quickhull3d` as they are. Node cannot load
  `quickhull3d`, so `globe.ts` stays a file of its own.
- One browser test with Chromium's software graphics (`--use-webgpu-adapter=swiftshader`), in CI. It
  draws one frame and checks that ships, cells and the globe are there.

Traps: `onBeforeRender` calls back in the reverse of the order of registration, so register once. A change
to a material needs `markMaterialUboDirty`. The engine makes the canvas sharper than today unless
`maxDevicePixelRatio` is 1.

**After:** nothing. **Files:** new files in `render/` and `test/render/`, `package.json` (`"@babylonjs/lite":
"1.48.0"`, exact). **Solid:** none of it is Solid code. It has no signals and no components.

## Done when

- [ ] Only `render/renderer.ts` imports `@babylonjs/lite`.
- [ ] The browser test passes in CI, with no graphics card.
- [ ] A test loses the graphics device on purpose, and the picture comes back.
- [ ] The files that the site downloads do not change.

## Log

- 2026-12-25: filed.
