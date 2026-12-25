---
title: Move to the coming neat-js release
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

The training library, [neat-js](https://github.com/neat-evolution/neat-js), has a large release coming.
This repo moves to it when it is out. The matching changes here are on the `feat/lamarkian` branch:

- **`EvolutionSession`**, a new way to run training, replaces the code here that does it by hand.
- **Engine speed.** The game state is kept in arrays of numbers, not objects.
- **Scoring** is rebuilt, with a breakdown of where the points came from.
- **The training command line** is rebuilt around profiles, which are named sets of options.

The branch still tells agents the wrong directions. The fix on `main`
([261225-agents-bearing-drifts](../closed/261225-agents-bearing-drifts.md)) must go into its new engine
and its new scenario code too, and its scenario bank must be replaced.

It cannot merge yet. It needs neat-js packages that are not published: `evolution-session`, `rl-core`,
`telemetry` and `worker-runtime`. The branch also left before the move to Vite+, so the tools and many
files differ.

## Done when

- [ ] The neat-js packages are published.
- [ ] The branch's work is on `main`, on the repo's current tools, with `yarn check` and `yarn test`
      passing.
- [ ] The tests in `test/encoding/directions.test.ts` pass on the new engine.
- [ ] Observe mode and tic-tac-toe both train in a production build.
- [ ] The docs in `packages/hexagonoids-environment/docs/` and `packages/hexagonoids-demo/docs/` match
      the new code.

## Log

- 2026-12-25: filed. Waiting for the neat-js release.
- 2026-12-25: added the direction fix, which the branch does not have.
