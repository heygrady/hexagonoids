---
title: Node itself sometimes crashes while tests run
status: open
track: repo
created: 2026-12-25
updated: 2026-12-25
---

A test run can fail because Node crashes, not because a test does. Then the log has no failed test. It says
something like this, and the tests of one file are missing from the count:

```
Error: [vitest-pool]: Worker forks emitted error.
Caused by: Error: Worker exited unexpectedly with signal SIGSEGV
```

**What to do:** run it again. If the same file crashes twice in a row, look further, because then it may be
our code that triggers it.

Two kinds were seen with Node 24.11.1, on a busy Mac. Nobody has looked for them in the logs of CI.

| Where Node crashes                                             | Seen                            | Known as                                                                     |
| -------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------- |
| WebAssembly in worker threads (`ThreadIsolation`, or `SIGILL`) | 13 times, in other programs     | most likely [nodejs/node#66366](https://github.com/nodejs/node/issues/66366) |
| Garbage collection (`ClearStaleLeftTrimmedPointerVisitor`)     | 3 times, in `GameMenu.test.tsx` | nothing found                                                                |

- The first happens when worker threads that use WebAssembly stop while others run. Node uses WebAssembly to
  strip types from a `.ts` file, so a worker written in TypeScript is enough. It is fixed in V8, but not in
  Node 24 when this was written. In the issue's table it does not happen with `--no-wasm-code-gc`.
- [nodejs/node#64841](https://github.com/nodejs/node/issues/64841) looks like the second, a crash on a machine
  that is short of processor time. But its cause was HTTP/2 in Node 24.15 and later, which these tests do not use.

## Done when

- [ ] `.node-version` names a version with the fix for #66366.
- [ ] The second kind has not come back for a while, or has a cause.

## Log

- 2026-12-25: filed, so that a red run is recognised. Nobody looks for the cause now.
- 2026-12-25: `GameMenu.test.tsx` ran about 1,250 times in one afternoon, and Node crashed in 3 of them, at the same
  place each time. That file loads all of Babylon.js again for each test.
- 2026-12-25: the app no longer has Babylon.js, so the second kind may be gone.
