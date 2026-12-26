---
title: Remove the last of Babylon.js
status: closed
track: repo
created: 2026-12-25
updated: 2026-12-25
---

Phase 8 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

After phase 6 nothing uses Babylon.js, but a package and some words still name it.

- Delete `packages/h3-babylon`. The engine has the same helpers in `physics/latLng.ts`. Check that the app
  uses those. Versions of the package that are published stay as they are.
- Move what is still of use from the project folder: `compare.mjs`, `measure.mjs`, `browser.mjs` and
  `page-clock.js` are good for the next upgrade of Lite. They work with two builds of the site. The app's
  `docs/testing.md` links to one of them, and `launchWithWebGpu.ts` names `browser-test.md`.
- Update `README.md` and `AGENTS.md`. Phase 6 did the README and the docs of `apps/hexagonoids`. Write down how to
  upgrade Lite: exact version, at least 7 days old, pictures before and after.
- The front page of the site still thanks an assistant for help to "tame Babylon.js". The owner wrote that. Ask first.
- A comment in the engine's `createReactiveEngine.ts` names Babylon. Phase 7 deletes that file.

**After:** phase 6. It does not overlap with phase 7. **Files:** as listed. **Solid:** no Solid code changes.

## Done when

- [x] `git grep -i babylonjs/core` finds nothing outside changelogs, changesets and `.devnotes`.
- [x] `yarn.lock` has no `@babylonjs/core`.
- [x] `yarn check`, `yarn test` and `yarn build` pass.
- [x] The home page downloads less than 250 kB of JavaScript (gzip), not counting sound. It is 224 kB.

## Log

- 2026-12-25: filed.
- 2026-12-25: phase 6 deleted the experiment and did the app's docs. Took both out of this ticket.
- 2026-12-25: done. The package is gone. The scripts are in `apps/hexagonoids/scripts`, and
  `apps/hexagonoids/docs/babylon-lite.md` says how to upgrade Lite with them. The browser test now starts Chromium in the
  one way that works on a Mac and in CI, in place of four. Compared with the build before, no pixel differs in Play
  and in an arena. The thanks on the front page stay until the owner has decided.
