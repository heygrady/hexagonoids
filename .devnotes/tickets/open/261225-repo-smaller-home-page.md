---
title: Keep training data out of the home page's download
status: open
track: repo
created: 2026-12-25
updated: 2026-12-25
---

Phase 1 of [the move to Babylon Lite](../../projects/01-babylon-lite/README.md).

The home page downloads 1073 kB of JavaScript (gzip). 486 kB of that is a bank of training scenarios that
only observe mode reads. Observe mode asks for it with a late `import()`, but the chunk rules in
`apps/hexagonoids/astro.config.js` put all of `hexagonoids-demo` in one chunk, and the page needs a few
small functions from that package.

A rule that gives the data a chunk of its own was tried. The home page went from 1073 kB to 589 kB:

```js
if (/hexagonoids-demo\/.*\/data\/scenario/.test(id)) return 'scenario-bank'
```

It goes above the rule for `packages/`. This has nothing to do with Babylon, so it can land at any time.

**After:** nothing. **Files:** `apps/hexagonoids/astro.config.js`. **Solid:** no Solid code changes.

## Done when

- [ ] The home page of the built site does not download the scenario data, and is at least 450 kB (gzip)
      smaller than before.
- [ ] In the built site, observe mode still loads the scenarios and trains in its workers, with no error
      in the console.

## Log

- 2026-12-25: filed. The rule was tried on a build. Observe mode was not tried with it.
