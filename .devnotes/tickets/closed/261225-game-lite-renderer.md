---
title: A renderer on Babylon Lite, not used yet
status: closed
track: game
created: 2026-12-25
updated: 2026-12-25
---

Phase 3 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

The one file that knows about Babylon Lite. It makes the scene once: globe, cells, the shapes, the score's
digits, three lights and the camera. After that it takes lists of matrices and colours, and draws them.

It is in `apps/hexagonoids/src/components/hexagonoids/render/`, and the experiment now uses it too. The site
does not import any of it until phase 6. Phase 5 fills the lists in `instances.ts`.

What it does more than the experiment did:

- It does not draw a list that is empty.
- When the graphics device is lost, it makes the whole scene again on a new one, also in a pause. It reports
  when it cannot. Lite's own `enableDeviceLostSceneRecovery` is not used: in 1.48.0 it crashes the page (see
  the log).
- It tells apart "there is no WebGPU" and any other fault.
- The lists have room for all that can be there, such as every cell of the globe. In 41 long games the
  experiment came to 976 of its 1,024 triangles for cells. What does not fit is left out.
- It has a list for spawn debug's red markers.

`globe.ts` is a file of its own, because Node cannot load `quickhull3d`.

`yarn test:browser` draws with Chromium's software graphics, in CI in a job of its own. Here is
[what to try when it fails there](../../../apps/hexagonoids/docs/testing.md#in-a-real-browser).

Traps: `onBeforeRender` calls back in the reverse of the order of registration, so register once. The
engine makes the canvas sharper than today unless `maxDevicePixelRatio` is 1.

**After:** nothing. **Files:** new files in `render/` and `test/render/`, `package.json` (`"@babylonjs/lite":
"1.48.0"`, exact). **Solid:** none of it is Solid code. It has no signals and no components.

## Done when

- [x] Only `render/renderer.ts` imports `@babylonjs/lite`.
- [x] The browser test passes in CI, with no graphics card.
- [x] A test loses the graphics device on purpose, and the picture comes back.
- [x] The files that the site downloads do not change.

## Log

- 2026-12-25: filed.
- 2026-12-25: built. The pictures are byte for byte those of the experiment. The site's 128 files are the
  same with and without it. The browser test passes on a Mac. It has not run in CI, so that box is open.
- 2026-12-25: Lite 1.48.0 has a fault. After a lost device, its recovery makes the meshes again, but not the
  matrices of thin instances. The next frame writes to a buffer of the old device, and Chromium ends the
  page. It happens in software and on a real graphics card. No issue in Lite's repo mentions it.
- 2026-12-25: the browser test passes in CI on Linux, in 77 seconds. Done.
