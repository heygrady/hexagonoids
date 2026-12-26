---
title: One tournament that trains agents, in place of two that do not
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Phase 3 of [strong tic-tac-toe agents](../../projects/02-tictactoe-training/README.md). What was
built and the numbers behind it are there. Below is what was wrong with the old code.

`packages/tournament-strategy` had two strategies, and neither did what its name says.

`GlickoStrategy`, which the page uses:

- It is not a Swiss tournament. It plays all rounds first and updates the ratings once, at the end. The
  pairing sorts by a rating that never changes in between, so results do not decide who meets whom.
- It does not use what Glicko-2 adds. From equal ratings, one update at the end puts the players in the
  same order as counting their points does.
- A match result is `a / (a + b)` of two weighted scores, not a win, a draw or a loss. `winDelta` is in the
  options, and nothing reads it.
- The fixed opponents play 1,750 games for each agent, and the tournament about 14.
- A score above its expected range throws an error and ends the training.
- It draws from `Math.random`, so no training run can be repeated from its seed.
- With all of that, training goes better without it: 5.8% losses to a random mover with the fixed opponents
  alone, 11.6% with the tournament added (12 runs a side, p < 0.001).

`SwissTournamentStrategy`, which nothing uses:

- From the second round on, it looks up an agent's points by its place in its species alone. The points are
  kept by species and place. So every agent outside species 0 is paired by someone else's points, or by 0.

Both pack the species and the place into one number that is too small
([261225-agents-tournament-ids](261225-agents-tournament-ids.md)).

## Done when

- [x] One strategy is left, named for what it does. The other is gone.
- [x] Its logic is in small pure functions that know nothing of neat-js: who meets whom, what a result is
      worth, who enters the hall of fame.
- [x] It needs only who won, drew or lost. A game with more than two players works too.
- [x] The same seed gives the same training run.
- [x] Every setting has a line that explains it, and a default that was measured.
- [x] Trained with it, agents do better on the exam than with the page's score of today, in at least 12
      runs a side.

## Log

- 2026-12-25: filed. The faults were found by reading the code, and the rank agreement by running it.
- 2026-12-25: the owner approved the design.
- 2026-12-25: done. `ReplayTournament` is the only strategy. Two things changed from the design: a match is shared
  among those who win it, which closes most of the holes, and only old champions are opponents. Of the five
  settings, `matches` is left.
