---
title: Move to the neat-js release
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

The training library, [neat-js](https://github.com/neat-evolution/neat-js), had a large release on
2026-12-25. This ticket moved the repo to it. The main change is **`EvolutionSession`**, which runs a
training and owns its workers, its seed, stopping, and what to save. Code here did all of that by hand.

The `feat/lamarkian` branch had its own version of this move, against packages that were never released in
that form, on the old tools and the old engine. It was not merged. What else it has, and what of that is
worth taking, is in [261225-agents-lamarkian-ideas](../open/261225-agents-lamarkian-ideas.md).

## Done when

- [x] The neat-js packages are published.
- [x] Every package here uses them, and `yarn check` and `yarn test` pass.
- [x] Observe mode and tic-tac-toe both train in the dev server and in a production build, in a real
      browser, without special Vite settings. `yarn test:browser` checks it.
- [x] Saved opponents and runs from before are ignored without a crash.
- [x] The docs match the code.

## Log

- 2026-12-25: filed. Waiting for the neat-js release.
- 2026-12-25: added the direction fix, which the branch does not have.
- 2026-12-25: the branch's scoring, engine and command line are no longer part of this ticket.
- 2026-12-25: done. The same settings learn about as well as before. Random numbers changed in the library,
  so a seed gives other games than it did. Two runs with the same seed now give the same agents, which they
  did not before.
