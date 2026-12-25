---
title: Take what is worth having from the feat/lamarkian branch
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

`feat/lamarkian` is a long branch from March to December 2026. It cannot merge any more: it left before the
move to Vite+, Solid 2 and the released neat-js, and it still tells agents the wrong directions
([261225-agents-bearing-drifts](../closed/261225-agents-bearing-drifts.md)). Its training part is replaced
([261225-agents-neat-js-release](../closed/261225-agents-neat-js-release.md)). Some of the rest is worth
taking over, as new work on today's code. Nothing below was measured or tried on `main`.

**Worth having, in this order:**

1. **Where a score came from.** `computeFitnessBreakdown` and `computeGateBreakdown` in the environment
   package give each part of an agent's fitness. Today's score rejects the best known pilot
   ([261225-agents-observe-beats-random](261225-agents-observe-beats-random.md)), and this would show why.
   It adds numbers and changes no score, so it can land alone.
2. **Conflicting turns.** The branch counts the frames in which an agent presses left and right together
   (`turnConflictFrames`), and can take points off for it.
3. **Its new scoring rules.** One combined rule for "does it use all its buttons", and training moments
   that are mirrored so that agents cannot learn them by heart. These change every score. Take them one at a
   time, and compare with the method in the ticket above.
4. **A faster engine.** Positions and speeds are arrays of numbers (`Float64Array`), and ships, rocks and
   bullets are reused. The renderer's plan already takes Babylon.js out of the engine's maths
   ([261225-game-engine-maths](261225-game-engine-maths.md)). Do that first, then measure whether arrays
   still win enough to be worth it.
5. **Profiles as the source of defaults.** On the branch, the command line takes its defaults and help
   from the chosen profile. That is what
   [261225-agents-training-tools-drift](261225-agents-training-tools-drift.md) needs. The move to the oclif
   framework that comes with it is not needed for it.

**Not worth taking:** its own training and worker code, which the release replaces.

**A question for the owner, not work yet:** the branch also has agents that learn during their life
(PPO, a form of reinforcement learning). It needs `rl-core`, which neat-js has not released.

## Done when

- [ ] Items 1 and 2 are on `main`, or this ticket says why not.
- [ ] Items 3 to 5 have tickets of their own, or are turned down here.
- [ ] The `feat/lamarkian` branch is deleted, or this ticket says what it is kept for.

## Log

- 2026-12-25: filed, from a read of the branch's commits and its largest files. Split from
  [261225-agents-neat-js-release](../closed/261225-agents-neat-js-release.md).
