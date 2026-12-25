---
title: Training help, scripts and comments that no longer match the code
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Found while checking the training notes against the code. Each is small. Paths are in
`packages/hexagonoids-demo/` unless they say otherwise.

- **Help text.** `demo --help` shows old defaults, such as 0.6 and 0.4 for the rock and accuracy weights.
  Training uses the default profile, which has 0.9 and 0.1. The gate options and the scenario options
  have the same problem. `--kill-ratio`, `--lab-root` and `--dry-run` work but are not listed.
- **A script with nothing to read.** `yarn profile:sim-analyze` reads timings that no code writes any
  more. The options that wrote them (`--perfProfile` and two others) are gone from the command. They were
  still in the README until 2026-12-25.
- **Old numbers in comments and output.** `scripts/inspect-inputs.js` and, in the environment package,
  `src/agents/neatAgent.ts` say an agent has 34 inputs. It has 90.
- **Old names in comments.** `scripts/hyperparam-search.js` gives the wrong path for the default profile.
  In the engine, `createReactiveEngine.ts` and `reseedGame.ts` describe a record mode that was removed.
  In the app, `ObserveController.tsx` says its training comes "in later sessions".
- **A repeated number.** The count of directions around the ship, `CONE_COUNT`, is written out again in
  `curriculumSnapshot.ts` and `runCurriculum.ts` in the environment package.
- **Units.** The engine's object sizes (`SHIP_RADIUS` and the others in `constants.ts`) do not say that
  they are in world units. Divide by `RADIUS` to get an angle.

The command line and the profiles are rebuilt on the `feat/lamarkian` branch. Check there first
([261225-agents-neat-js-release](261225-agents-neat-js-release.md)).

## Done when

- [ ] Each item above is fixed or no longer applies.
- [ ] The help text takes its defaults from the profile, so that they cannot drift again.

## Log

- 2026-12-25: filed.
