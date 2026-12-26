---
title: Take what is worth having from the feat/lamarkian branch
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

`feat/lamarkian` is a long branch from March to December 2026. It cannot merge any more: it left before the
move to Vite+, Solid 2 and the released neat-js, and it still tells agents the wrong directions
([261225-agents-bearing-drifts](261225-agents-bearing-drifts.md)). Its training part is replaced
([261225-agents-neat-js-release](261225-agents-neat-js-release.md)). Some of the rest is worth
taking over, as new work on today's code. Nothing below was measured or tried on `main`.

**Worth having: a faster engine.** Positions and speeds are arrays of numbers (`Float64Array`), and ships,
rocks and bullets are reused. Babylon.js is out of the engine's maths already
([261225-game-engine-maths](261225-game-engine-maths.md)). Measure whether arrays still win enough to be
worth it.

**Not worth taking:** its own training and worker code, which the release replaces. Its new rules for the
score, and its ways to show where a score came from: a score is only points now. Its profiles: training has
ten options.

**A question for the owner, not work yet:** the branch also has agents that learn during their life
(PPO, a form of reinforcement learning). It needs `rl-core`, which neat-js has not released.

## Done when

- [x] The faster engine has a ticket of its own, or is turned down here.
- [x] The `feat/lamarkian` branch is deleted, or this ticket says what it is kept for.

## Log

- 2026-12-25: filed, from a read of the branch's commits and its largest files. Split from
  [261225-agents-neat-js-release](261225-agents-neat-js-release.md).
- 2026-12-25: four of the five ideas are turned down. They were about the old score and its settings, which
  are gone.
- 2026-12-25: done. What made that engine fast is on `main` now, written new for today's code:
  - **Taken: no list of places.** Every ship and bullet is compared with every rock. That is 20% of a step.
  - **Not taken: arrays of numbers.** Moving a rock takes 15 ns with a `Float64Array` and 12 ns with today's objects. With ten
    rocks, a step of that branch takes 0.84 µs and one of `main` 0.76.
  - **Not taken: using rocks and bullets again.** Collecting garbage is 1 to 2% of training. And a bullet that is gone could
    come back as another one while something still holds it.
  - **Not taken: one array for all outputs of a network.** No difference in 12 generations.
  - **Not taken: both turn keys at once are no turn.** Already so today, to within 1.5 degrees a second, and a network never presses
    both.
  - Its two fixes for training were on `main` already: all networks of a generation play the same games, and opponents
    are drawn with whole numbers.

  The largest cost was not in that branch: how rule-based pilots think ahead
  ([the numbers](../../projects/03-hexagonoids-training/README.md#how-fast-it-trains)). The branch stays for the experiments
  with agents that learn during their life (PPO).
