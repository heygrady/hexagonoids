---
title: Remove the last of Babylon.js
status: open
track: repo
created: 2026-12-25
updated: 2026-12-25
---

Phase 8 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

After phase 6 nothing uses Babylon.js, but a package, some words and the experiment still name it.

- Delete `packages/h3-babylon`. The engine has the same helpers in `physics/latLng.ts`. Check that the app
  uses those. Versions of the package that are published stay as they are.
- Delete `apps/hexagonoids/src/experiments/babylon-lite` and `test/experiments/babylonLite.test.ts`.
- Move what is still of use from the project folder: `compare.mjs`, `measure.mjs`, `browser.mjs` and
  `page-clock.js` are good for the next upgrade of Lite. Point them at the site, or delete them.
- Update `README.md`, `AGENTS.md`, both READMEs and the docs in `apps/hexagonoids`. Write down how to
  upgrade Lite: exact version, at least 7 days old, pictures before and after.
- Leave the chunk rules in `astro.config.js`. They are for the training workers.

**After:** phase 6. It does not overlap with phase 7. **Files:** as listed. **Solid:** no Solid code changes.

## Done when

- [ ] `git grep -i babylonjs/core` finds nothing outside changelogs, changesets and `.devnotes`.
- [ ] `yarn.lock` has no `@babylonjs/core`.
- [ ] `yarn check`, `yarn test` and `yarn build` pass.
- [ ] The home page downloads less than 250 kB of JavaScript (gzip), not counting sound.

## Log

- 2026-12-25: filed.
