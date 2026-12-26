---
title: The page offers the agent that is really the strongest
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Phase 4 of [strong tic-tac-toe agents](../../projects/02-tictactoe-training/README.md).

The page keeps the agent with the best score of all generations and lets the visitor play it. Part of that
score says how an agent did against its own generation, so scores from two generations cannot be compared.

In 24 measured runs this did little harm. The page's pick was about as good as the best agent of the last
generation. It will matter with the new tournament, where the best of every generation scores about the same. In all 96 runs
of the last sketch, the page's rule would have kept the best agent of the very first generation, which loses 23%
to a random mover.

A rematch between the champions of all generations avoids that. With weak scores it also found better agents
than the last generation's best. With the last sketch it did not (1.9% against 1.6%, 24 runs), so taking the last
generation's best may be enough. The strongest agent of that generation loses 1.0%, so there is a little to gain.

## Done when

- [x] The page picks its agent by a rematch of champions, on the same tests for all of them.
- [x] In at least 12 runs, that agent does no worse on the exam than the best of the last generation, on
      average, and the numbers are in the project.
- [x] `shared.ts` no longer compares the fitness of two generations, and no longer throws when two
      fitness numbers differ.

## Log

- 2026-12-25: filed.
- 2026-12-25: done. The page keeps the champion that loses the fewest of 2,000 new matches, among the best agents of
  four populations and the champion from before. `shared.ts` compares nothing any more.
