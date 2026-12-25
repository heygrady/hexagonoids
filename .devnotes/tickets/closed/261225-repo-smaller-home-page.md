---
title: Keep training data out of the home page's download
status: closed
track: repo
created: 2026-12-25
updated: 2026-12-25
---

The home page downloaded 1073 kB of JavaScript (gzip). 486 kB of that was a bank of training scenarios that
only observe mode reads. Observe mode asks for it with a late `import()`, but the chunk rules in
`apps/hexagonoids/astro.config.js` put all of `hexagonoids-demo` in one chunk, and the page needs a few
small functions from that package.

A new rule gives the scenarios a chunk of their own.

## Done when

- [x] The home page of the built site does not download the scenario data, and is at least 450 kB (gzip)
      smaller than before.
- [x] In the built site, observe mode still loads the scenarios and trains in its workers, with no error
      in the console.

## Log

- 2026-12-25: filed.
- 2026-12-25: Measured on the built site, in Chromium. The home page went from 1073 to 590 kB (gzip), and
  from 2862 to 2222 kB unpacked.
- 2026-12-25: Observe mode loaded all 1024 scenarios and trained for 3 generations with full games,
  scenarios and curriculum exercises, and for 19 generations when opened from the home page with Shift+O.
  The console had no errors or warnings. Tic-tac-toe trained for 10 generations; its one message is the
  missing `/favicon.ico`, as before. The worker files are the same as before, byte for byte.
- 2026-12-25: Closed (done).
