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

**Worth having: a faster engine.** Positions and speeds are arrays of numbers (`Float64Array`), and ships,
rocks and bullets are reused. The renderer's plan already takes Babylon.js out of the engine's maths
([261225-game-engine-maths](261225-game-engine-maths.md)). Do that first, then measure whether arrays still
win enough to be worth it.

**Not worth taking:** its own training and worker code, which the release replaces. Its new rules for the
score, and its ways to show where a score came from: a score is only points now. Its profiles: training has
ten options.

**A question for the owner, not work yet:** the branch also has agents that learn during their life
(PPO, a form of reinforcement learning). It needs `rl-core`, which neat-js has not released.

## Done when

- [ ] The faster engine has a ticket of its own, or is turned down here.
- [ ] The `feat/lamarkian` branch is deleted, or this ticket says what it is kept for.

## Log

- 2026-12-25: filed, from a read of the branch's commits and its largest files. Split from
  [261225-agents-neat-js-release](../closed/261225-agents-neat-js-release.md).
- 2026-12-25: four of the five ideas are turned down. They were about the old score and its settings, which
  are gone.
